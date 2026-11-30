import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { SCOPE_BOARD_ID, SCOPE, setSimpleColumn, addUpdateToItem, getScopeById } from "@/lib/monday";
import { track } from "@vercel/analytics/server";
import { sendStatusEmail, sendTeamAlert } from "@/lib/email";
import { mondayBoardUrl } from "@/lib/links";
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

    // The optional monthly plan is a subscription checkout, not a build milestone.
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
