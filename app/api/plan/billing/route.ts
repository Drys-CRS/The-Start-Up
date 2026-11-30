import { NextRequest, NextResponse } from "next/server";
import { listDealsForEmail } from "@/lib/db";
import { billingPortalUrl, canCancel, isLive, plansForDeal } from "@/lib/managed-plans";
import { PORTAL_COOKIE, readSession } from "@/lib/portal-auth";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Opens the Stripe page for changing the card on a plan, or cancelling it.
// Changing the card is always allowed. Cancelling waits for the minimum term,
// checked here as well as hidden in the portal.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "plan-billing", 10, 60_000);
  if (limited) return limited;

  const email = readSession(req.cookies.get(PORTAL_COOKIE)?.value);
  if (!email) {
    return NextResponse.json({ error: "Your session has ended. Request a new sign-in link." }, { status: 401 });
  }

  const { ref, action } = await req.json().catch(() => ({}));
  if (action !== "card" && action !== "cancel") {
    return NextResponse.json({ error: "Unknown request." }, { status: 400 });
  }

  const deal = (await listDealsForEmail(email)).find(d => d.ref_no === ref);
  if (!deal) return NextResponse.json({ error: "We could not find that project." }, { status: 404 });

  try {
    const plan = (await plansForDeal(deal.id)).find(isLive);
    if (!plan) return NextResponse.json({ error: "This project has no active plan." }, { status: 404 });

    if (action === "cancel" && !canCancel(plan)) {
      return NextResponse.json(
        {
          error: plan.cancel_at_period_end
            ? "This plan is already set to end."
            : "You can cancel here once your minimum term ends. If something is wrong, email support@tsu.agency.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ url: await billingPortalUrl(plan, action) });
  } catch (e) {
    console.error("[plan] could not open billing:", e);
    return NextResponse.json(
      { error: "We could not open billing just now. Try again, or email support@tsu.agency." },
      { status: 502 },
    );
  }
}
