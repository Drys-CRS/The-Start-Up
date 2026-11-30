import Stripe from "stripe";
import type { AgreedTerms } from "./billing";
import { COMPANY, LEGAL_UPDATED } from "./company";
import { supabase } from "./db";
import { dealKind } from "./links";
import { PLANS, PLANS_ON_SALE, PLAN_MIN_MONTHS, usd, type PlanKey } from "./pricing";
import { SITE_URL } from "./site";
import { isDelivered } from "./status";

// Managed Systems plans: starting one, and keeping our copy of each Stripe
// subscription correct.
//
// Stripe decides what a customer is charged. A managed_plans row is a mirror
// of one subscription, and it is only ever written by syncPlanFromStripe,
// which reads the subscription fresh from Stripe. Webhook events can arrive
// late, twice or out of order, so they say which subscription changed and
// nothing else in them is trusted.
//
// Like lib/billing, these report failure rather than hide it.

/** Set on everything we create, so other subscriptions on the account are left alone. */
export const PLAN_PURPOSE = "managed_plan";

/** The checkout that takes a build's final balance and starts its plan. */
export const HANDOVER_PURPOSE = "handover";

/** Stripe statuses where the subscription still exists and can still charge. */
const LIVE = new Set(["active", "trialing", "past_due", "unpaid", "paused"]);

/** Paying, or late paying. What counts towards monthly revenue. */
const EARNING = new Set(["active", "past_due"]);

export const isLive = (p: { status: string }) => LIVE.has(p.status);
export const isEarning = (p: { status: string }) => EARNING.has(p.status);
export const hasPaymentProblem = (p: { status: string }) => p.status === "past_due" || p.status === "unpaid";

export const isPlanKey = (v: unknown): v is PlanKey => typeof v === "string" && Object.keys(PLANS).includes(v);

/** The plan's current name, or the stored key if we no longer sell it. */
export const planName = (tier: string): string => (isPlanKey(tier) ? PLANS[tier].name : tier);

/** What this client pays for a plan: the price they signed for if it is the plan
 *  in their agreement, otherwise today's. */
export const planPriceFor = (
  tier: PlanKey,
  agreed?: { planTier: string | null; planPriceUsd: number | null } | null,
): number => (agreed?.planTier === tier && agreed.planPriceUsd ? agreed.planPriceUsd : PLANS[tier].monthlyUsd);

export type PlanRow = {
  id: string;
  created_at: string;
  scope_lock_id: string;
  email: string;
  tier: string;
  source: "build" | "review" | "existing";
  status: string;
  amount_cents: number;
  currency: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  started_at: string | null;
  min_term_ends_at: string | null;
  canceled_at: string | null;
};

export const PLAN_FIELDS =
  "id, created_at, scope_lock_id, email, tier, source, status, amount_cents, currency, stripe_customer_id, " +
  "stripe_subscription_id, current_period_end, cancel_at_period_end, started_at, min_term_ends_at, canceled_at";

function db() {
  const client = supabase();
  if (!client) throw new Error("Supabase is not configured");
  return client;
}

function stripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key, { apiVersion: "2026-05-27.dahlia" });
}

const iso = (seconds: number | null | undefined) => (seconds ? new Date(seconds * 1000).toISOString() : null);

/** Every plan a deal has had, newest first. Throws if they cannot be read. */
export async function plansForDeal(scopeLockId: string): Promise<PlanRow[]> {
  const { data, error } = await db()
    .from("managed_plans")
    .select(PLAN_FIELDS)
    .eq("scope_lock_id", scopeLockId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []) as unknown as PlanRow[];
}

/** The minimum term is over, so the customer can cancel for themselves. */
export const canCancel = (p: PlanRow, now: number = Date.now()): boolean =>
  !p.cancel_at_period_end && (!p.min_term_ends_at || Date.parse(p.min_term_ends_at) <= now);

/** The same day `months` later, or that month's last day when it is shorter. */
export function addMonths(from: Date, months: number): Date {
  const d = new Date(from);
  const dayOfMonth = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dayOfMonth, lastDay));
  return d;
}

// ── Starting a plan ──────────────────────────────────────────────────────────

// One Stripe product per plan, with an id we choose. Describing the product
// inside each checkout would add another copy to the account every time. The
// price still comes from lib/pricing at the moment of checkout.
async function planProduct(stripe: Stripe, key: PlanKey): Promise<string> {
  const id = `tsu_plan_${key}`;
  try {
    const found: any = await stripe.products.retrieve(id);
    if (!found?.deleted) return id;
  } catch (e: any) {
    if (e?.code !== "resource_missing") throw e;
  }
  try {
    await stripe.products.create({
      id,
      name: `Managed Systems: ${PLANS[key].name}`,
      description: `${PLANS[key].improvementsPerMonth} improvements a month. ${PLANS[key].responseLabel}.`,
    });
  } catch (e: any) {
    // Two first checkouts at once: the other one made it.
    if (e?.code !== "resource_already_exists") throw e;
  }
  return id;
}

export type PlanCheckout = {
  url?: string;
  /** Why there is no url. */
  reason?: "not_on_sale" | "not_delivered" | "has_plan" | "no_deal";
};

/**
 * Stripe Checkout for a plan on a delivered deal. Throws when the deal or its
 * plans cannot be read, because the alternative is selling someone a second one.
 *
 * The caller must already have proved who the customer is and recorded that
 * they accepted the terms.
 */
export async function createPlanCheckout(
  deal: { mondayItemId: string; stage: string; email: string },
  tier: PlanKey,
): Promise<PlanCheckout> {
  if (!PLANS_ON_SALE) return { reason: "not_on_sale" };
  if (!isDelivered(deal.stage)) return { reason: "not_delivered" };

  // Read here rather than taken from the caller: the plan is attached to this
  // row, and a subscription with no row to attach to would charge unseen.
  const { data: row, error } = await db()
    .from("scope_locks")
    .select("id, ref_no, tier, plan_tier, plan_price_usd")
    .eq("monday_item_id", deal.mondayItemId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!row) return { reason: "no_deal" };

  const plans = await plansForDeal(row.id);
  if (plans.some(isLive)) return { reason: "has_plan" };

  const stripe = stripeClient();
  const monthlyUsd = planPriceFor(tier, {
    planTier: row.plan_tier,
    planPriceUsd: row.plan_price_usd ? Number(row.plan_price_usd) : null,
  });
  const metadata = {
    purpose: PLAN_PURPOSE,
    plan_tier: tier,
    scope_lock_id: row.id,
    ref: row.ref_no,
    // A build paid for by wire never reaches the handover checkout, so its
    // plan starts here instead.
    source: dealKind(row.tier) === "review" ? "review" : row.plan_tier ? "build" : "existing",
    min_months: String(PLAN_MIN_MONTHS),
    terms_version: LEGAL_UPDATED,
    terms_accepted_at: new Date().toISOString(),
  };

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    payment_method_types: ["card"],
    // Someone coming back keeps their Stripe customer, and their receipts.
    ...(plans[0] ? { customer: plans[0].stripe_customer_id } : { customer_email: deal.email }),
    client_reference_id: deal.mondayItemId,
    metadata,
    subscription_data: { metadata },
    line_items: [
      {
        price_data: {
          currency: "usd",
          product: await planProduct(stripe, tier),
          unit_amount: Math.round(monthlyUsd * 100),
          recurring: { interval: "month" },
        },
        quantity: 1,
      },
    ],
    custom_text: {
      submit: {
        message:
          `${usd(monthlyUsd)} is charged today and every month until you cancel. ` +
          `${PLAN_MIN_MONTHS}-month minimum, then month to month. Cancel from your portal, or email ${COMPANY.supportEmail}.`,
      },
    },
    success_url: `${SITE_URL}/sign/paid?type=plan&ref=${encodeURIComponent(row.ref_no)}`,
    cancel_url: `${SITE_URL}/status?ref=${encodeURIComponent(row.ref_no)}`,
  });

  return { url: session.url || undefined };
}

/**
 * One checkout that takes a build's final balance and starts the plan signed
 * for with it. Nothing recurring exists in Stripe before this, so nothing
 * recurring can be charged before delivery, however late a build runs.
 *
 * Null when the deal already has a live plan, so only the balance is owed.
 * Throws when anything cannot be read.
 */
export async function createHandoverCheckout(o: {
  deal: AgreedTerms;
  mondayItemId: string;
  email: string;
  buildName: string;
  balanceUsd: number;
}): Promise<string | null> {
  const { deal } = o;
  if (!isPlanKey(deal.planTier) || !deal.planPriceUsd) throw new Error(`deal ${deal.refNo} has no complete plan terms`);

  const plans = await plansForDeal(deal.id);
  if (plans.some(isLive)) return null;

  const stripe = stripeClient();
  const balanceCents = Math.round(o.balanceUsd * 100);
  const shared = {
    plan_tier: deal.planTier,
    scope_lock_id: deal.id,
    ref: deal.refNo,
    balance_cents: String(balanceCents),
  };

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    payment_method_types: ["card"],
    ...(plans[0] ? { customer: plans[0].stripe_customer_id } : { customer_email: o.email }),
    client_reference_id: o.mondayItemId,
    metadata: { ...shared, purpose: HANDOVER_PURPOSE, payment_type: "balance" },
    subscription_data: {
      metadata: {
        ...shared,
        purpose: PLAN_PURPOSE,
        source: "build",
        min_months: String(PLAN_MIN_MONTHS),
        terms_version: deal.termsVersion || "",
      },
    },
    line_items: [
      {
        // No interval, so this is charged once, on the first invoice.
        price_data: {
          currency: "usd",
          product_data: { name: `Final balance: ${o.buildName}` },
          unit_amount: balanceCents,
        },
        quantity: 1,
      },
      {
        price_data: {
          currency: "usd",
          product: await planProduct(stripe, deal.planTier),
          unit_amount: Math.round(deal.planPriceUsd * 100),
          recurring: { interval: "month" },
        },
        quantity: 1,
      },
    ],
    custom_text: {
      submit: {
        message:
          `Today: ${usd(o.balanceUsd)} final balance and ${usd(deal.planPriceUsd)} for the first month of your plan. ` +
          `Then ${usd(deal.planPriceUsd)} every month until you cancel, with a ${PLAN_MIN_MONTHS}-month minimum, as in your agreement.`,
      },
    },
    success_url: `${SITE_URL}/sign/paid?type=handover&ref=${encodeURIComponent(deal.refNo)}`,
    cancel_url: `${SITE_URL}/status?ref=${encodeURIComponent(deal.refNo)}`,
  });
  return session.url;
}

/** A Stripe page that does one thing: change the card, or cancel. */
export async function billingPortalUrl(plan: PlanRow, action: "card" | "cancel"): Promise<string> {
  // Opening on a single action hides the rest of Stripe's portal. That is what
  // keeps cancelling out of reach until the minimum term is over.
  const session = await stripeClient().billingPortal.sessions.create({
    customer: plan.stripe_customer_id,
    return_url: `${SITE_URL}/status`,
    flow_data:
      action === "cancel"
        ? { type: "subscription_cancel", subscription_cancel: { subscription: plan.stripe_subscription_id } }
        : { type: "payment_method_update" },
  });
  return session.url;
}

// ── Keeping up with Stripe ───────────────────────────────────────────────────

/** The subscription an invoice belongs to. Older API versions put it at the top
 *  level, and a webhook endpoint keeps the version it was created with. */
export function invoiceSubscriptionId(invoice: any): string | null {
  const sub = invoice?.parent?.subscription_details?.subscription ?? invoice?.subscription ?? null;
  return typeof sub === "string" ? sub : sub?.id || null;
}

/**
 * Read a subscription from Stripe and store what it says. Null when it is not
 * one of ours. Throws when it could not be read or saved, so the webhook can
 * ask Stripe to try again.
 */
export async function syncPlanFromStripe(subscriptionId: string): Promise<PlanRow | null> {
  let sub: any;
  try {
    sub = await stripeClient().subscriptions.retrieve(subscriptionId);
  } catch (e: any) {
    // Not on this account, so not ours. Retrying would never find it.
    if (e?.code === "resource_missing") return null;
    throw e;
  }
  const meta = sub.metadata || {};
  if (meta.purpose !== PLAN_PURPOSE || !meta.scope_lock_id) return null;

  const items: any[] = sub.items?.data || [];
  const started = new Date((sub.start_date || sub.created) * 1000);

  const { data, error } = await db()
    .from("managed_plans")
    .upsert(
      {
        updated_at: new Date().toISOString(),
        scope_lock_id: meta.scope_lock_id,
        email: sub.customer_email || (await customerEmail(sub.customer)),
        tier: meta.plan_tier || "unknown",
        source: ["build", "review"].includes(meta.source) ? meta.source : "existing",
        status: sub.status,
        amount_cents: items.reduce((sum, i) => sum + (i.price?.unit_amount || 0) * (i.quantity || 1), 0),
        currency: sub.currency || "usd",
        stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
        stripe_subscription_id: sub.id,
        current_period_end: iso(items[0]?.current_period_end ?? sub.current_period_end),
        // A scheduled end can be stored as either field.
        cancel_at_period_end: !!(sub.cancel_at_period_end || (sub.cancel_at && sub.status !== "canceled")),
        started_at: started.toISOString(),
        // From the minimum they agreed to, not today's.
        min_term_ends_at: addMonths(started, Number(meta.min_months) || PLAN_MIN_MONTHS).toISOString(),
        canceled_at: iso(sub.canceled_at),
        raw: { metadata: meta, cancel_at: iso(sub.cancel_at), ended_at: iso(sub.ended_at) },
      },
      { onConflict: "stripe_subscription_id" },
    )
    .select(PLAN_FIELDS)
    .single();
  if (error) throw error;
  return data as unknown as PlanRow;
}

async function customerEmail(customer: string | { id: string; email?: string | null }): Promise<string> {
  if (typeof customer !== "string") return customer?.email || "";
  const found: any = await stripeClient().customers.retrieve(customer);
  return found?.email || "";
}

/**
 * Record a paid plan invoice, once. Throws on failure. The first invoice can
 * also include a build's final balance, which is recorded on its own, so it is
 * taken off here and never counted as plan income.
 */
export async function recordPlanInvoice(invoice: any, plan: PlanRow, mondayItemId: string | null): Promise<number> {
  const first = invoice.billing_reason === "subscription_create";
  const balance = first ? Number(invoice.parent?.subscription_details?.metadata?.balance_cents) || 0 : 0;
  const amount = Math.max(0, (invoice.amount_paid || 0) - balance);
  if (!amount) return 0;

  const { error } = await db()
    .from("payments")
    .upsert(
      {
        stripe_invoice_id: invoice.id,
        kind: "plan",
        scope_lock_id: plan.scope_lock_id,
        managed_plan_id: plan.id,
        monday_item_id: mondayItemId,
        amount_cents: amount,
        currency: (invoice.currency || "usd").toLowerCase(),
        status: "paid",
        customer_email: plan.email || invoice.customer_email || null,
        raw: { billing_reason: invoice.billing_reason, balance_cents: balance },
      },
      { onConflict: "stripe_invoice_id" },
    );
  if (error) throw error;
  return amount;
}

/** The deal a plan belongs to. Null if it cannot be read: only used for wording. */
export async function dealForPlan(
  plan: PlanRow,
): Promise<{ ref_no: string; company: string | null; email: string; monday_item_id: string | null } | null> {
  try {
    const { data } = await db()
      .from("scope_locks")
      .select("ref_no, company, email, monday_item_id")
      .eq("id", plan.scope_lock_id)
      .maybeSingle();
    return (data as any) || null;
  } catch {
    return null;
  }
}
