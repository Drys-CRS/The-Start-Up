import { NextRequest, NextResponse } from "next/server";
import { resolveScopeLock } from "@/lib/monday";
import { createCheckoutUrl } from "@/lib/payments";
import { isDepositPaid, isReviewPaid, paymentDue } from "@/lib/status";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "checkout", 10, 60_000);
  if (limited) return limited;

  const { ref, item, email, paymentType = "deposit" } = await req.json().catch(() => ({}));

  // Identity and price both come from the Monday record, never the request, so a
  // customer can't pay against someone else's item or edit ?t= down to a cheaper tier.
  const record = await resolveScopeLock({ ref, item, email });
  if (!record) {
    return NextResponse.json(
      { error: "We couldn't find an agreement matching that reference and email." },
      { status: 404 },
    );
  }

  if (paymentType === "deposit" && isDepositPaid(record.stageLabel)) {
    return NextResponse.json(
      { error: "The deposit for this agreement has already been paid." },
      { status: 409 },
    );
  }

  if (paymentType === "full" && isReviewPaid(record.stageLabel)) {
    return NextResponse.json({ error: "This review has already been paid for." }, { status: 409 });
  }

  // Later payments follow the stage: the 80% once the MVP plan is ready, and the
  // balance, which can start a plan, only when the build is ready to hand over.
  // The deposit is looser, because it is paid seconds after signing, when the
  // new stage may not have reached Monday yet.
  if ((paymentType === "mvp" || paymentType === "balance") && paymentDue(record.stageLabel) !== paymentType) {
    return NextResponse.json({ error: "That payment isn't due yet." }, { status: 409 });
  }

  let url: string | null = null;
  try {
    url = await createCheckoutUrl(record, paymentType);
  } catch (e) {
    console.error("[checkout] could not start checkout:", e);
    return NextResponse.json(
      { error: "We could not start checkout just now. Try again, or email support@tsu.agency." },
      { status: 502 },
    );
  }
  if (!url) {
    return NextResponse.json(
      { error: "That payment does not apply to this agreement. Please contact us." },
      { status: 400 },
    );
  }

  return NextResponse.json({ url });
}
