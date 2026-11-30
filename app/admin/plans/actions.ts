"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { findScopeLock, logActivity } from "@/lib/db";
import { sendPlanOffer } from "@/lib/email";
import { isLive, plansForDeal, syncPlanFromStripe } from "@/lib/managed-plans";
import { ADMIN_COOKIE, readSession } from "@/lib/portal-auth";
import { PLANS_ON_SALE } from "@/lib/pricing";
import { isDelivered } from "@/lib/status";

export type PlanActionResult = { ok: boolean; message: string };

const admin = () => readSession(cookies().get(ADMIN_COOKIE)?.value, "admin");
const SIGNED_OUT = { ok: false, message: "Your session has ended. Sign in again." };

/** Read one subscription from Stripe again, in case a webhook never arrived. */
export async function resyncPlan(subscriptionId: string): Promise<PlanActionResult> {
  if (!admin()) return SIGNED_OUT;
  try {
    const plan = await syncPlanFromStripe(subscriptionId);
    revalidatePath("/admin/plans");
    return plan
      ? { ok: true, message: `Up to date: ${plan.status}.` }
      : { ok: false, message: "Stripe has no Managed Systems plan with that id." };
  } catch (e) {
    console.error("[plans] resync failed", e);
    return { ok: false, message: `Could not read it from Stripe: ${String(e).slice(0, 160)}` };
  }
}

/** Email a client whose work is delivered, inviting them to choose a plan. */
export async function emailPlanOffer(refNo: string): Promise<PlanActionResult> {
  const me = admin();
  if (!me) return SIGNED_OUT;
  if (!PLANS_ON_SALE) return { ok: false, message: "Plans aren't on sale yet." };

  const deal = await findScopeLock({ refNo });
  if (!deal?.id || !deal.email) return { ok: false, message: "Couldn't find that deal, or it has no email address." };
  if (!isDelivered(deal.stage)) return { ok: false, message: "Offer a plan once the work has been delivered." };

  try {
    if ((await plansForDeal(deal.id)).some(isLive)) return { ok: false, message: "This client already has a plan." };
  } catch (e) {
    console.error("[plans] could not read plans", e);
    return { ok: false, message: "Couldn't check whether they already have a plan, so nothing was sent." };
  }

  const sent = await sendPlanOffer({ to: deal.email, company: deal.company || "", ref: deal.ref_no });
  await logActivity({
    kind: "emailed",
    scopeLockId: deal.id,
    actor: "admin",
    body: sent ? "Plan offer emailed" : "Tried to email the plan offer, but it failed",
    data: { to: deal.email, sent, by: me },
  });
  revalidatePath(`/admin/deals/${encodeURIComponent(refNo)}`);
  return sent
    ? { ok: true, message: `Plan offer sent to ${deal.email}.` }
    : { ok: false, message: "Resend didn't accept the email. Check the email log." };
}
