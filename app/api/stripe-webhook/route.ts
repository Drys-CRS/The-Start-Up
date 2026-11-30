import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { SCOPE_BOARD_ID, SCOPE, setSimpleColumn, addUpdateToItem, getScopeById } from "@/lib/monday";
import { track } from "@vercel/analytics/server";
import { sendPlanStarted, sendStatusEmail, sendTeamAlert } from "@/lib/email";
import { mondayBoardUrl } from "@/lib/links";
import {
  PLAN_PURPOSE, dealForPlan, hasPaymentProblem, invoiceSubscriptionId, isLive, planName, plansForDeal,
  recordPlanInvoice, syncPlanFromStripe, type PlanRow,
} from "@/lib/managed-plans";
import { SITE_URL } from "@/lib/site";
import { dbConfigured, findScopeLock, logActivity, recordPayment, updateScopeLock } from "@/lib/db";
import { claimEvent, receiveEvent } from "@/lib/billing";
import type { MilestoneKey } from "@/lib/pricing";
import { STAGE_AFTER_PAYMENT } from "@/lib/status";

export const runtime = "nodejs";

// Stripe may deliver an event more than once, and retries whenever we answer
// 500. Each event runs in this order so that either is safe:
//   1. Stop if it has already been handled.
//   2. Do the work that must not be lost. It is all repeatable: set a stage,
//      upsert a payment by session id. If any of it fails, answer 500 and
//      Stripe sends the event again.
//   3. Claim the event. Only one delivery can.
//   4. The winner sends the emails and alerts and writes the timeline, once.
const retry = () => NextResponse.json({ error: "downstream failed" }, { status: 500 });
const received = () => NextResponse.json({ received: true });

const usdCents = (cents: number) => `$${(cents / 100).toLocaleString("en-US")}`;

// Everything after a plan starts: renewals, failed payments, cancellations.
async function handlePlanEvent(event: Stripe.Event) {
  const seen = await receiveEvent(event);
  if (!seen.ok) return retry();
  if (seen.processed) return received();

  const object: any = event.data.object;
  const subscriptionId = event.type.startsWith("invoice.") ? invoiceSubscriptionId(object) : object.id;

  let plan: PlanRow | null = null;
  let deal: Awaited<ReturnType<typeof dealForPlan>> = null;
  let paid = 0;
  try {
    plan = subscriptionId ? await syncPlanFromStripe(subscriptionId) : null;
    if (plan) {
      deal = await dealForPlan(plan);
      if (event.type === "invoice.paid") paid = await recordPlanInvoice(object, plan, deal?.monday_item_id || null);
    }
  } catch (e) {
    console.error("stripe webhook: plan event failed", event.type, event.id, e);
    return retry();
  }

  const claim = await claimEvent(event.id);
  if (!claim.ok) return retry();
  if (!claim.claimed || !plan) return received();

  const before: any = (event.data as any).previous_attributes || {};
  const name = planName(plan.tier);
  let note = "";
  let alert = "";

  if (event.type === "invoice.paid" && paid) {
    note = `${name} plan payment received (${usdCents(paid)})`;
  } else if (event.type === "invoice.payment_failed") {
    note = `${name} plan payment failed`;
    alert = "A plan payment failed";
  } else if (event.type === "customer.subscription.deleted") {
    note = `${name} plan ended`;
    alert = "A plan has ended";
  } else if (
    event.type === "customer.subscription.updated" &&
    plan.cancel_at_period_end &&
    ("cancel_at_period_end" in before || "cancel_at" in before)
  ) {
    note = `${name} plan set to end`;
    alert = "A plan is set to end";
  }

  try {
    if (note) {
      await logActivity({
        kind: "plan",
        scopeLockId: plan.scope_lock_id,
        body: note,
        data: { subscription: plan.stripe_subscription_id, status: plan.status },
      });
    }
    if (alert) {
      await sendTeamAlert({
        subject: `${alert}: ${deal?.company || plan.email}`,
        heading: alert,
        ref: deal?.ref_no,
        rows: [
          ["Client", deal?.company],
          ["Email", deal?.email || plan.email],
          ["Plan", `${name}, ${usdCents(plan.amount_cents)} a month`],
          ["Stripe status", plan.status],
          ["Paid up to", plan.current_period_end?.slice(0, 10)],
          ["What to do", hasPaymentProblem(plan) ? "They can update their card in the portal." : null],
          ["Reference", deal?.ref_no],
        ],
        link: { label: "Open plans", url: `${SITE_URL}/admin/plans` },
      });
    }
  } catch (e) {
    console.error("plan side-effect failed", e);
  }
  return received();
}

// A plan bought through checkout. This sends the welcome. The payment itself is
// recorded from its invoice, in handlePlanEvent.
async function handlePlanCheckout(event: Stripe.Event, session: Stripe.Checkout.Session) {
  const subscriptionId =
    typeof session.subscription === "string" ? session.subscription : session.subscription?.id || "";

  let plan: PlanRow | null = null;
  let others: PlanRow[] = [];
  try {
    plan = subscriptionId ? await syncPlanFromStripe(subscriptionId) : null;
    if (!plan) throw new Error(`no plan for session ${session.id}`);
    others = (await plansForDeal(plan.scope_lock_id)).filter(p => p.id !== plan!.id && isLive(p));
  } catch (e) {
    console.error("stripe webhook: plan checkout failed", session.id, e);
    return retry();
  }

  const claim = await claimEvent(event.id);
  if (!claim.ok) return retry();
  if (!claim.claimed) return received();

  const deal = await dealForPlan(plan);
  const price = usdCents(plan.amount_cents);
  try {
    await logActivity({
      kind: "plan",
      scopeLockId: plan.scope_lock_id,
      actor: "customer",
      body: `Started the ${planName(plan.tier)} plan (${price} a month)`,
      data: { subscription: plan.stripe_subscription_id, session: session.id },
    });
    await Promise.allSettled([
      sendPlanStarted({
        to: deal?.email || plan.email,
        planName: planName(plan.tier),
        amountCents: plan.amount_cents,
        minTermEndsAt: plan.min_term_ends_at,
        ref: deal?.ref_no || "",
      }),
      deal?.monday_item_id
        ? addUpdateToItem(
            deal.monday_item_id,
            `<strong>Managed Systems plan started</strong><br>${planName(plan.tier)}, ${price} a month`,
          )
        : Promise.resolve(null),
      sendTeamAlert({
        // Never refunded automatically: which one to keep is a person's call.
        subject: others.length
          ? `ACTION NEEDED: ${deal?.company || plan.email} now has ${others.length + 1} live plans`
          : `Plan started: ${deal?.company || plan.email}`,
        heading: others.length ? "This client is being charged for more than one plan" : "A client started a plan",
        ref: deal?.ref_no,
        rows: [
          ["Client", deal?.company],
          ["Email", deal?.email || plan.email],
          ["Plan", `${planName(plan.tier)}, ${price} a month`],
          ["Other live plans", others.map(o => o.stripe_subscription_id).join(", ")],
          ["What to do", others.length ? "Cancel and refund the extra one in Stripe." : null],
          ["Reference", deal?.ref_no],
        ],
        link: { label: "Open plans", url: `${SITE_URL}/admin/plans` },
      }),
      track("Managed Plan Started", { tier: plan.tier }),
    ]);
  } catch (e) {
    console.error("plan checkout side-effect failed", e);
  }
  return received();
}

export async function POST(req: NextRequest) {
  // Lazy-init: constructing Stripe at module scope breaks `next build` when
  // STRIPE_SECRET_KEY isn't present at build time (fresh clone / preview env).
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
    apiVersion: "2026-05-27.dahlia",
  });

  const sig     = req.headers.get("stripe-signature") || "";
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET || "");
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Bad signature: ${msg}` }, { status: 400 });
  }

  if (
    event.type === "invoice.paid" ||
    event.type === "invoice.payment_failed" ||
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    return handlePlanEvent(event);
  }

  if (event.type === "checkout.session.completed") {
    const session     = event.data.object as Stripe.Checkout.Session;
    const scopeLockId = session.client_reference_id;
    const paymentType = ((session.metadata?.payment_type as string) || "deposit") as MilestoneKey;
    const customerEmail = session.customer_details?.email || session.customer_email || null;

    // Completed is not the same as paid: a delayed payment method completes
    // checkout first and settles, or fails, later. Only money that has arrived
    // may move a deal forward. A subscription on trial has nothing to pay yet.
    if (session.mode !== "subscription" && session.payment_status !== "paid") {
      console.warn("stripe webhook: checkout completed but unpaid", session.id, session.payment_status);
      return received();
    }

    const seen = await receiveEvent(event);
    if (!seen.ok) return retry();
    if (seen.processed) return received();

    if (session.mode === "subscription" && session.metadata?.purpose === PLAN_PURPOSE) {
      return handlePlanCheckout(event, session);
    }

    // The optional $150 support plan is a subscription checkout, not a build milestone.
    // Without this guard it falls through as a "deposit" and marks the Scope Lock
    // "Deposit Paid" even though no deposit was paid.
    if (session.mode === "subscription") {
      const monthlyDeal = scopeLockId ? await findScopeLock({ mondayItemId: scopeLockId }) : null;
      const saved = await recordPayment({
        stripeSessionId: session.id,
        kind: "monthly",
        scopeLockId: monthlyDeal?.id || null,
        mondayItemId: scopeLockId,
        amountCents: session.amount_total ?? null,
        currency: session.currency || "usd",
        customerEmail,
      });
      if (!saved && dbConfigured()) return retry();

      const claim = await claimEvent(event.id);
      if (!claim.ok) return retry();
      if (!claim.claimed) return received();

      if (scopeLockId) {
        await addUpdateToItem(
          scopeLockId,
          `<strong>Monthly plan started</strong><br>Stripe session: ${session.id}`,
        );
      }
      if (monthlyDeal?.id) {
        await logActivity({
          kind: "payment",
          scopeLockId: monthlyDeal.id,
          actor: "customer",
          body: "Started the monthly support plan",
          data: { session: session.id },
        });
      }
      await Promise.allSettled([
        sendTeamAlert({
          subject: "Monthly plan started",
          heading: "A customer started the monthly plan",
          rows: [
            ["Email", customerEmail],
            ["Scope Lock item", scopeLockId],
            ["Stripe session", session.id],
          ],
          link: { label: "Open Scope Locks board", url: mondayBoardUrl(SCOPE_BOARD_ID) },
        }),
        track("Monthly Plan Started"),
      ]);
      return received();
    }

    const stageLabel = STAGE_AFTER_PAYMENT[paymentType];
    if (scopeLockId && stageLabel) {
      try {
        await setSimpleColumn(SCOPE_BOARD_ID, scopeLockId, SCOPE.stage, stageLabel);
      } catch (e) {
        console.error("Monday update failed", e);
        return retry();
      }

      // Look up the stored ref from the Monday item so the email can link the
      // customer straight to /status?ref=…
      const record = await getScopeById(scopeLockId).catch(() => null);
      const ref = record?.ref || "";
      const paidAt = new Date(event.created * 1000).toISOString();

      const deal = await findScopeLock({ mondayItemId: scopeLockId, refNo: ref });
      const saved = await recordPayment({
        stripeSessionId: session.id,
        kind: paymentType,
        scopeLockId: deal?.id || null,
        mondayItemId: scopeLockId,
        amountCents: session.amount_total ?? null,
        currency: session.currency || "usd",
        customerEmail,
        raw: { stage: stageLabel },
      });
      if (!saved && dbConfigured()) return retry();

      if (deal?.id) {
        const updated = await updateScopeLock(deal.id, {
          stage: stageLabel,
          // The first payment on the deal. For a review, that is the only one.
          ...(paymentType === "deposit" || paymentType === "full" ? { depositPaidAt: paidAt } : {}),
          ...(paymentType === "balance" ? { deliveredAt: paidAt } : {}),
        });
        if (!updated) return retry();
      }

      const claim = await claimEvent(event.id);
      if (!claim.ok) return retry();
      if (!claim.claimed) return received();

      // Everything below is best-effort: a successful payment must never become
      // a webhook 500 because an update or email failed.
      const amount = session.amount_total != null
        ? `${(session.amount_total / 100).toFixed(2)} ${session.currency?.toUpperCase()}`
        : "—";

      try {
        await addUpdateToItem(
          scopeLockId,
          `<strong>Payment received</strong><br>Stage: ${stageLabel}<br>Amount: ${amount}<br>Stripe session: ${session.id}`,
        );
        await sendStatusEmail({ to: customerEmail, stageLabel, ref });

        if (deal?.id) {
          await logActivity({
            kind: "payment",
            scopeLockId: deal.id,
            actor: "customer",
            body: `Payment received (${amount}), stage moved to ${stageLabel}`,
            data: { paymentType, session: session.id },
          });
        }
        await Promise.allSettled([
          sendTeamAlert({
            subject: `Payment received: ${stageLabel} (${amount})`,
            heading: `Payment received — ${amount}`,
            rows: [
              ["Stage", stageLabel],
              ["Amount", amount],
              ["Email", customerEmail],
              ["Reference", ref],
              ["Scope Lock item", scopeLockId],
              ["Stripe session", session.id],
            ],
            link: { label: "Open Scope Locks board", url: mondayBoardUrl(SCOPE_BOARD_ID) },
          }),
          track("Payment Completed", { type: paymentType }),
        ]);
      } catch (e) {
        console.error("post-payment side-effect failed", e);
      }
    }
  }

  return received();
}
