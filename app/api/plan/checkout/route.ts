import { NextRequest, NextResponse } from "next/server";
import { listDealsForEmail } from "@/lib/db";
import { createPlanCheckout, isPlanKey, type PlanCheckout } from "@/lib/managed-plans";
import { getScopeStatus } from "@/lib/monday";
import { PORTAL_COOKIE, readSession } from "@/lib/portal-auth";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Start a Managed Systems plan from the customer portal.
//
// Only from the portal, behind its sign-in: an emailed link that led straight
// to a recurring charge could be forwarded, and would skip the terms. The
// customer ticks to accept them on the page with the price and minimum term.

const REASONS: Record<NonNullable<PlanCheckout["reason"]>, string> = {
  not_on_sale: "Plans aren't available to buy yet.",
  not_delivered: "You can choose a plan once your project has been delivered.",
  has_plan: "This project already has a plan.",
  no_deal: "We could not set up a plan for this project. Please email support@tsu.agency.",
};

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "plan-checkout", 10, 60_000);
  if (limited) return limited;

  const email = readSession(req.cookies.get(PORTAL_COOKIE)?.value);
  if (!email) {
    return NextResponse.json({ error: "Your session has ended. Request a new sign-in link." }, { status: 401 });
  }

  const { ref, tier, accept } = await req.json().catch(() => ({}));
  if (!isPlanKey(tier)) return NextResponse.json({ error: "Choose a plan." }, { status: 400 });
  if (accept !== true) {
    return NextResponse.json({ error: "Tick the box to accept the terms." }, { status: 400 });
  }

  // Unlike viewing the portal, the project must be named: falling back to the
  // newest one could attach a recurring charge to the wrong project.
  const deal = (await listDealsForEmail(email)).find(d => d.ref_no === ref);
  if (!deal) return NextResponse.json({ error: "We could not find that project." }, { status: 404 });

  try {
    // The live stage, from Monday. A plan never starts on a guess about
    // whether the work has been delivered.
    const record = await getScopeStatus(deal.ref_no);
    if (!record) throw new Error("could not read the deal from Monday");

    const result = await createPlanCheckout(
      { mondayItemId: record.itemId, stage: record.stageLabel, email },
      tier,
    );
    if (result.url) return NextResponse.json({ url: result.url });
    return NextResponse.json(
      { error: (result.reason && REASONS[result.reason]) || "We could not start checkout. Please try again." },
      { status: 409 },
    );
  } catch (e) {
    console.error("[plan] could not start checkout:", e);
    return NextResponse.json(
      { error: "We could not start checkout just now. Try again, or email support@tsu.agency." },
      { status: 502 },
    );
  }
}
