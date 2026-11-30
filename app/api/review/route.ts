import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { rateLimit } from "@/lib/rate-limit";
import { createItem, SCOPE, SCOPE_BOARD_ID, today } from "@/lib/monday";
import { logActivity, recordScopeLock } from "@/lib/db";
import { createCheckoutUrl } from "@/lib/payments";
import { sendReviewConfirmation, sendTeamAlert } from "@/lib/email";
import { mondayBoardUrl, payUrl } from "@/lib/links";
import { TIER_CONFIG, priceFor } from "@/lib/pricing";
import { LEGAL_UPDATED } from "@/lib/company";

export const runtime = "nodejs";

// A request for a Production Readiness Review.
//
// Saved before payment, like a Build Plan: if checkout fails or the tab is
// closed, the request is still on the board and the payment link is in the
// customer's inbox. There is no agreement to sign, so accepting the terms and
// confirming they may give us access are required here and stored with the
// price they accepted.
//
// The form asks what kind of data a tool holds, never for the data itself, and
// never for passwords or keys. Access is arranged after payment.

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "review", 5, 60_000);
  if (limited) return limited;

  const b = await req.json().catch(() => ({}));
  const r = {
    company: text(b.company, 120),
    contact: text(b.contact, 120),
    email: text(b.email, 200).toLowerCase(),
    vertical: text(b.vertical, 60),
    tool: text(b.tool, 1500),
    location: text(b.location, 300),
    builtWith: text(b.builtWith, 200),
    users: text(b.users, 200),
    concerns: text(b.concerns, 1500),
    dataTypes: (Array.isArray(b.dataTypes) ? b.dataTypes : []).slice(0, 12).map((d: unknown) => text(d, 60)).filter(Boolean),
  };

  if (!/^\S+@\S+\.\S+$/.test(r.email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (!r.company || !r.tool) {
    return NextResponse.json({ error: "Tell us your company name and what the tool does." }, { status: 400 });
  }
  if (b.acceptTerms !== true || b.acceptAuthority !== true) {
    return NextResponse.json({ error: "Tick both boxes to continue." }, { status: 400 });
  }

  const refNo = `RR-${Date.now().toString().slice(-8)}`;
  const tierLabel = TIER_CONFIG.review.value;
  const price = priceFor("review");
  const acceptedAt = new Date().toISOString();

  // The board and the admin pages already show these four columns for a build,
  // so the answers go in the closest one. The originals are kept in raw.
  const workflow = [
    r.dataTypes.length ? `Data it holds: ${r.dataTypes.join(", ")}.` : "",
    r.users ? `Who uses it: ${r.users}` : "",
  ].filter(Boolean).join("\n");
  const integrations = [r.builtWith && `Built with: ${r.builtWith}`, r.location && `Where: ${r.location}`]
    .filter(Boolean)
    .join("; ");

  let itemId: string;
  try {
    itemId = await createItem(SCOPE_BOARD_ID, r.company, {
      [SCOPE.contact]: r.contact,
      [SCOPE.email]: { email: r.email, text: r.email },
      [SCOPE.tier]: { label: tierLabel },
      [SCOPE.currency]: "USD",
      [SCOPE.goal]: { text: r.tool },
      [SCOPE.bottleneck]: { text: r.concerns },
      [SCOPE.workflow]: { text: workflow },
      [SCOPE.integrations]: integrations,
      [SCOPE.stage]: { label: "Review Requested" },
      [SCOPE.submitted]: { date: today() },
      [SCOPE.ref]: refNo,
    });
  } catch (e) {
    console.error("[review] could not save the request:", e);
    return NextResponse.json(
      { error: "We could not save your request. Try again, or email support@tsu.agency." },
      { status: 502 },
    );
  }

  // Recorded before the email so the email log can attach itself to this deal.
  const dealId = await recordScopeLock({
    refNo,
    email: r.email,
    company: r.company,
    contact: r.contact,
    tier: tierLabel,
    goal: r.tool,
    bottleneck: r.concerns,
    workflow,
    integrations,
    stage: "Review Requested",
    mondayItemId: itemId,
    vertical: r.vertical,
    amountUsd: price.total,
    termsVersion: LEGAL_UPDATED,
    raw: { ...r, acceptedTermsAt: acceptedAt, confirmedAuthorityAt: acceptedAt },
  });

  const emailed = await sendReviewConfirmation({
    to: r.email,
    company: r.company,
    ref: refNo,
    payUrl: payUrl({ itemId, email: r.email }),
  });

  // If Stripe is unavailable the request still stands, and the emailed link
  // starts a fresh checkout.
  let url: string | null = null;
  try {
    url = await createCheckoutUrl({ itemId, email: r.email, tierLabel, ref: refNo }, "full");
  } catch (e) {
    console.error("[review] could not start checkout:", e);
  }

  waitUntil(
    Promise.allSettled([
      dealId
        ? logActivity({
            kind: "submitted",
            scopeLockId: dealId,
            actor: "customer",
            body: `Requested a Readiness Review (${r.company})`,
            data: { ref: refNo, vertical: r.vertical, emailed, checkoutStarted: !!url },
          })
        : Promise.resolve(null),
      sendTeamAlert({
        subject: `Readiness Review requested: ${r.company}`,
        heading: "A Readiness Review was requested",
        ref: refNo,
        rows: [
          ["Company", r.company],
          ["Contact", r.contact],
          ["Email", r.email],
          ["Type of firm", r.vertical],
          ["The tool", r.tool],
          ["Built with", r.builtWith],
          ["Where", r.location],
          ["Data", r.dataTypes.join(", ")],
          ["Users", r.users],
          ["Concerns", r.concerns],
          ["Reference", refNo],
          ["Status", "Not paid yet"],
          ["Confirmation emailed", emailed ? "Yes" : "No, check Resend"],
        ],
        link: { label: "Open Scope Locks board", url: mondayBoardUrl(SCOPE_BOARD_ID) },
      }),
    ]),
  );

  return NextResponse.json({ ok: true, refNo, url, emailed });
}
