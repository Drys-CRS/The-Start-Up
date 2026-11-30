import { NextRequest, NextResponse } from "next/server";
import { getScopeStatus } from "@/lib/monday";
import { getCustomerBundle, listDealsForEmail } from "@/lib/db";
import { REVIEW_STAGES, STAGE_ORDER, isDelivered, isDepositPaid, isSignable, paymentDue, stageMeta } from "@/lib/status";
import { dealKind, payUrl, signUrl, tierKey, tierName } from "@/lib/links";
import { canCancel, hasPaymentProblem, isLive, isPlanKey, planName, planPriceFor, plansForDeal, type PlanRow } from "@/lib/managed-plans";
import { BUSINESS_HOURS, PLANS, PLANS_ON_SALE, PLAN_MIN_MONTHS, priceFor, usd, type PlanKey } from "@/lib/pricing";
import {
  PLAN_REQUEST_TYPES, REQUEST_STATUSES, REQUEST_TYPES, checksForPlan, dueLabel, improvementsIncluded,
  improvementsUsed, requestRef, requestsForDeal,
} from "@/lib/support";
import { rateLimit } from "@/lib/rate-limit";
import { PORTAL_COOKIE, readSession } from "@/lib/portal-auth";

export const runtime = "nodejs";

// Data behind the customer portal.
//
// Identity now comes from the session cookie, which only exists because
// somebody clicked a one-time link we emailed to that address. The reference
// number is no longer a credential: it is used to pick which of your projects
// to show, and it is checked against the deals your address actually owns.
// Passing someone else's reference gets you nothing.
//
// Scope is deliberately narrow — the customer's own milestones, payments, and
// requests. Admin notes, the internal timeline and the email log never appear here.

const REQUEST_PREFIX = "Customer requested an update: ";

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "portal", 20, 60_000);
  if (limited) return limited;

  const email = readSession(req.cookies.get(PORTAL_COOKIE)?.value);
  if (!email) {
    return NextResponse.json({ error: "Your session has ended. Request a new sign-in link." }, { status: 401 });
  }

  const deals = await listDealsForEmail(email);
  if (deals.length === 0) {
    return NextResponse.json({ error: "There are no projects on this address." }, { status: 404 });
  }

  // Which project. Only ever one this address owns.
  const { ref: wanted } = await req.json().catch(() => ({}));
  const chosen =
    (typeof wanted === "string" && deals.find(d => d.ref_no === wanted.trim())) || deals[0];

  const NOT_FOUND = NextResponse.json({ error: "We could not load that project." }, { status: 404 });

  // Monday holds the live stage, but it is a third party on the critical path
  // of a page the customer opens to find out what is happening. When it is
  // slow, down, or simply does not have this reference (backfilled deals were
  // written to Postgres before Monday knew their reference), the portal falls
  // back to our own row rather than telling someone their project does not
  // exist.
  let record: Awaited<ReturnType<typeof getScopeStatus>> | null = null;
  try {
    record = await getScopeStatus(chosen.ref_no);
  } catch {
    record = null;
  }

  const refNo = record?.ref || chosen.ref_no;
  const bundle = await getCustomerBundle(refNo);
  const deal = bundle.deal;
  if (!record && !deal) return NOT_FOUND;

  const stage = record?.stageLabel || deal?.stage || "";
  const meta = stageMeta(stage);
  const tierLabel = deal?.tier || record?.tierLabel || "";
  const kind = dealKind(tierLabel);
  const due = paymentDue(stage);

  // The one thing they can act on right now, if anything.
  const agreed = {
    planTier: deal?.plan_tier || null,
    planPriceUsd: deal?.plan_price_usd ? Number(deal.plan_price_usd) : null,
  };
  const key = tierKey(tierLabel);
  const price = key ? priceFor(key, deal?.amount_usd ? Number(deal.amount_usd) : null) : null;
  const milestone = price?.schedule.find(m => m.key === due);

  // Their plan. Read here because it changes what the last payment includes.
  let plan: PlanRow | null = null;
  let plansRead = false;
  if (deal) {
    try {
      plan = (await plansForDeal(deal.id)).find(isLive) || null;
      plansRead = true;
    } catch (e) {
      console.error("[portal] could not read plans:", e);
    }
  }

  let action: { kind: "sign" | "pay"; label: string; url: string; note?: string } | null = null;
  if (kind === "build" && isSignable(stage)) {
    action = {
      kind: "sign",
      label: "Review and sign your agreement",
      url: signUrl({
        ref: refNo,
        itemId: record?.itemId || deal?.monday_item_id || "",
        email: record?.email || deal?.email || email,
        tierLabel,
        plan: agreed.planTier,
      }),
    };
  } else if (due && milestone) {
    // Paying the balance starts the plan, unless it is already running.
    const startsPlan = due === "balance" && isPlanKey(agreed.planTier) && !!agreed.planPriceUsd && !plan;
    action = {
      kind: "pay",
      label:
        due === "full" ? "Pay for your review"
        : due === "mvp" ? "Approve the plan and pay"
        : due === "balance" ? (startsPlan ? "Pay the balance and start your plan" : "Pay the final balance")
        : "Pay your deposit",
      note: startsPlan
        ? `${usd(milestone.amount)} final balance, plus ${usd(agreed.planPriceUsd!)} for the first month of ${planName(agreed.planTier!)}. Then ${usd(agreed.planPriceUsd!)} a month until you cancel, with a ${PLAN_MIN_MONTHS}-month minimum.`
        : `${usd(milestone.amount)}`,
      url: payUrl({ itemId: record?.itemId || deal?.monday_item_id || "", email: record?.email || deal?.email || email }),
    };
  }

  // The plans they can choose from. If their own plans couldn't be read we offer
  // none: offering one to somebody who already pays for one is worse.
  // Only with a live stage from Monday, which is what checkout will check.
  const offerPlans = PLANS_ON_SALE && plansRead && !plan && !!record && isDelivered(stage);

  // Support, for a client on a plan or under warranty. Without it the portal
  // falls back to the general request form, which still reaches us.
  let support: Record<string, unknown> | null = null;
  const underWarranty = !!deal?.warranty_ends_at && Date.parse(deal.warranty_ends_at) > Date.now();
  if (deal && plansRead && (plan || underWarranty)) {
    try {
      const [requests, checks, used] = await Promise.all([
        requestsForDeal(deal.id),
        plan ? checksForPlan(plan.id) : Promise.resolve([]),
        plan ? improvementsUsed(plan.id) : Promise.resolve(0),
      ]);
      support = {
        mode: plan ? "plan" : "warranty",
        warrantyEndsAt: deal.warranty_ends_at,
        types: (plan ? PLAN_REQUEST_TYPES : (["defect"] as const)).map(value => ({ value, label: REQUEST_TYPES[value] })),
        responseLabel: plan && isPlanKey(plan.tier) ? PLANS[plan.tier].responseLabel : "We reply by email",
        businessHours: BUSINESS_HOURS.label,
        improvements: plan ? { used, included: improvementsIncluded(plan) } : null,
        requests: requests.map(r => ({
          number: requestRef(r),
          subject: r.subject,
          type: REQUEST_TYPES[r.type],
          status: REQUEST_STATUSES[r.status],
          createdAt: r.created_at,
          replyBy: r.response_due_at && !r.first_response_at ? dueLabel(r.response_due_at) : null,
          respondedAt: r.first_response_at,
        })),
        // Finished months only, and never our notes.
        checks: checks
          .filter(c => c.completed_at)
          .map(c => ({
            period: c.period,
            completedAt: c.completed_at,
            items: c.items.map(i => ({ label: i.label, done: i.done })),
          })),
      };
    } catch (e) {
      console.error("[portal] could not read support:", e);
    }
  }

  return NextResponse.json({
    ok: true,
    support,
    plan: plan && {
      name: planName(plan.tier),
      amountCents: plan.amount_cents,
      periodEnd: plan.current_period_end,
      ending: plan.cancel_at_period_end,
      minTermEndsAt: plan.min_term_ends_at,
      canCancel: canCancel(plan),
      paymentProblem: hasPaymentProblem(plan),
    },
    planOffers: offerPlans
      ? {
          minMonths: PLAN_MIN_MONTHS,
          businessHours: BUSINESS_HOURS.label,
          plans: Object.entries(PLANS).map(([key, p]) => ({
            key,
            name: p.name,
            monthlyUsd: planPriceFor(key as PlanKey, agreed),
            points: [
              "Hosting, security updates and backups",
              `${p.improvementsPerMonth} improvements a month`,
              p.responseLabel,
              ...(p.quarterlyRoadmap ? ["A roadmap every quarter"] : []),
            ],
          })),
        }
      : null,
    signedInAs: email,
    projects: deals.map(d => ({ ref: d.ref_no, company: d.company || "", stage: d.stage || "" })),
    ref: refNo,
    company: deal?.company || record?.name || "",
    contact: deal?.contact || "",
    tier: tierName(tierLabel),
    kind,
    stage,
    stages: kind === "review" ? REVIEW_STAGES : STAGE_ORDER,
    title: meta.title,
    description: meta.description,
    next: meta.next,
    step: meta.step,
    signedBy: deal?.signature_name || null,
    depositPaid: isDepositPaid(stage),
    milestones: {
      submitted: deal?.created_at || null,
      signed: deal?.signed_at || null,
      depositPaid: deal?.deposit_paid_at || null,
      delivered: deal?.delivered_at || null,
    },
    payments: bundle.payments.map(p => ({
      kind: p.kind,
      amountCents: p.amount_cents,
      currency: p.currency || "usd",
      at: p.created_at,
    })),
    requests: bundle.requests.map(r => ({
      at: r.created_at,
      // Stored with an internal prefix for the team's view; strip it for the customer.
      body: (r.body || "").startsWith(REQUEST_PREFIX) ? r.body.slice(REQUEST_PREFIX.length) : r.body,
    })),
    action,
  });
}
