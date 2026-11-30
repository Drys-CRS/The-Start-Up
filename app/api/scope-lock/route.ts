import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { waitUntil } from "@vercel/functions";
import { sendBuildPlanConfirmation, sendTeamAlert } from "@/lib/email";
import { mondayBoardUrl, signUrl } from "@/lib/links";
import { addUpdateToItem, createItem, SCOPE, SCOPE_BOARD_ID, today } from "@/lib/monday";
import { isPlanKey } from "@/lib/managed-plans";
import { PLANS, TIER_CONFIG, usd } from "@/lib/pricing";
import { logActivity, recordScopeLock } from "@/lib/db";

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "scope-lock", 5, 60_000);
  if (limited) return limited;

  const b = await req.json().catch(() => null);
  if (!b || !/.+@.+\..+/.test(b.email || "")) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }
  // Only what is on sale. An unknown tier used to become Premium, which is not.
  if (b.tier !== TIER_CONFIG.promo.value && b.tier !== TIER_CONFIG.advanced.value) {
    return NextResponse.json({ error: "Choose a package." }, { status: 400 });
  }
  if (!isPlanKey(b.plan)) {
    return NextResponse.json({ error: "Choose a monthly plan." }, { status: 400 });
  }
  const plan = PLANS[b.plan as keyof typeof PLANS];

  const refNo = `SL-${Date.now().toString().slice(-8)}`;
  const columnValues: Record<string, unknown> = {
    [SCOPE.contact]: b.contact || "",
    [SCOPE.email]: { email: b.email, text: b.email },
    [SCOPE.tier]: { label: b.tier },
    [SCOPE.currency]: b.currency || "USD",
    [SCOPE.goal]: { text: b.goal || "" },
    [SCOPE.bottleneck]: { text: b.bottleneck || "" },
    [SCOPE.workflow]: { text: b.workflow || "" },
    [SCOPE.musthaves]: { text: b.musthaves || "" },
    [SCOPE.integrations]: b.integrations || "",
    [SCOPE.startDate]: b.startDate ? { date: b.startDate } : { date: today() },
    [SCOPE.stage]: { label: "New" },
    [SCOPE.submitted]: { date: today() },
    [SCOPE.ref]: refNo,
  };
  try {
    const id = await createItem(SCOPE_BOARD_ID, b.company || b.email, columnValues);

    // Recorded before the email so the email log can attach itself to this deal.
    const dealId = await recordScopeLock({
      refNo,
      email: b.email,
      company: b.company,
      contact: b.contact,
      tier: b.tier,
      planTier: b.plan,
      currency: b.currency || "USD",
      goal: b.goal,
      bottleneck: b.bottleneck,
      workflow: b.workflow,
      musthaves: b.musthaves,
      integrations: b.integrations,
      startDate: b.startDate || null,
      stage: "New",
      mondayItemId: id,
      raw: b,
    });

    // Email the signing link right away, so the deal survives a closed tab.
    const emailed = await sendBuildPlanConfirmation({
      to: b.email,
      company: b.company || "",
      ref: refNo,
      signUrl: signUrl({ ref: refNo, itemId: id, email: b.email, tierLabel: b.tier, plan: b.plan }),
      tierLabel: b.tier,
    });
    waitUntil(
      (async () => {
        await addUpdateToItem(id, `<strong>Plan chosen</strong><br>${plan.name}, ${usd(plan.monthlyUsd)} a month from delivery`);
        if (!dealId) return;
        await logActivity({
          kind: "submitted",
          scopeLockId: dealId,
          actor: "customer",
          body: `Submitted a Build Plan (${b.company || b.email})`,
          data: { ref: refNo, tier: b.tier, startDate: b.startDate },
        });
        await logActivity({
          kind: "emailed",
          scopeLockId: dealId,
          body: emailed ? "Confirmation email with signing link sent" : "Confirmation email FAILED to send",
          data: { emailed },
        });
      })(),
    );
    waitUntil(
      sendTeamAlert({
        subject: `New Build Plan: ${b.company || b.email}`,
        heading: "A new Build Plan was submitted",
        rows: [
          ["Company", b.company],
          ["Contact", b.contact],
          ["Email", b.email],
          ["Tier", TIER_CONFIG.advanced.value === b.tier ? TIER_CONFIG.advanced.name : TIER_CONFIG.promo.name],
          ["Plan", `${plan.name}, ${usd(plan.monthlyUsd)} a month from delivery`],
          ["Primary goal", b.goal],
          ["Bottleneck", b.bottleneck],
          ["Target start", b.startDate],
          ["Reference", refNo],
          ["Confirmation emailed", emailed ? "Yes" : "No — check Resend configuration"],
        ],
        link: { label: "Open Scope Locks board", url: mondayBoardUrl(SCOPE_BOARD_ID) },
      }),
    );
    return NextResponse.json({ ok: true, itemId: id, refNo, emailed });
  } catch (e: any) {
    return NextResponse.json({ error: "Could not save scope lock", detail: String(e?.message || e) }, { status: 502 });
  }
}
