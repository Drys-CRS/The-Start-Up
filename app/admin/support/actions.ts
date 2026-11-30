"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { findScopeLock, latestMailboxMessage, logActivity } from "@/lib/db";
import { graphConfigured, sendAsSupport } from "@/lib/graph";
import { isLive, plansForDeal } from "@/lib/managed-plans";
import { ADMIN_COOKIE, readSession } from "@/lib/portal-auth";
import { withSignature } from "@/lib/signature";
import {
  PLAN_REQUEST_TYPES, REQUEST_STATUSES, checklistItems, checksForPlan, createRequest, currentMonth, businessToday,
  getRequest, isMonth, isRequestStatus, isRequestType, isTimeCategory, logTime, markResponded, requestRef,
  saveCheck, setImprovementMonth, setRequestStatus,
} from "@/lib/support";

// Every action checks the session itself. They need the admin's address anyway,
// to record who did the work.

export type SupportActionResult = { ok: boolean; message: string };

const admin = () => readSession(cookies().get(ADMIN_COOKIE)?.value, "admin");
const SIGNED_OUT: SupportActionResult = { ok: false, message: "Your session has ended. Sign in again." };

async function attempt(what: string, fn: () => Promise<SupportActionResult>): Promise<SupportActionResult> {
  try {
    return await fn();
  } catch (e: any) {
    console.error(`[support] ${what} failed`, e);
    return { ok: false, message: `That didn't work: ${String(e?.message || e).slice(0, 160)}` };
  }
}

const refreshRequest = (id: string) => {
  revalidatePath(`/admin/support/${id}`);
  revalidatePath("/admin/support");
};

/** Reply to the client as support@. The first reply stops the clock. */
export async function replyToRequest(id: string, text: string): Promise<SupportActionResult> {
  const me = admin();
  if (!me) return SIGNED_OUT;
  const body = (text || "").trim();
  if (!body) return { ok: false, message: "Write a message first." };
  if (!graphConfigured()) return { ok: false, message: "Microsoft Graph isn't configured, so this can't send mail." };

  return attempt("reply", async () => {
    const request = await getRequest(id);
    if (!request) return { ok: false, message: "Couldn't find that request." };

    // The deal's reference in the subject is how mailbox sync files the thread.
    const subject = `${requestRef(request)}: ${request.subject} (${request.refNo || ""})`;
    // Continue a thread only when it is this request's, or the client's reply
    // would arrive under an unrelated subject.
    const last = await latestMailboxMessage(request.scope_lock_id);
    const sameThread = !!last?.subject?.includes(requestRef(request));
    await sendAsSupport({
      to: request.requester_email,
      subject,
      bodyText: withSignature(body, me),
      replyToMessageId: sameThread ? last?.provider_id || null : null,
    });

    // The email has gone. If saving the reply time fails, say exactly that, or
    // somebody will send it twice.
    try {
      await markResponded(id);
      if (request.status === "open") await setRequestStatus(id, "in_progress");
    } catch (e) {
      console.error("[support] reply sent but not recorded", e);
      return { ok: false, message: "The reply was sent, but its time wasn't saved. Don't send it again. Use Mark as answered." };
    }
    await logActivity({
      kind: "support",
      scopeLockId: request.scope_lock_id,
      actor: "admin",
      body: `Replied to ${requestRef(request)}`,
      data: { request: id, by: me, preview: body.slice(0, 200) },
    });
    refreshRequest(id);
    return { ok: true, message: `Sent to ${request.requester_email}.` };
  });
}

/** For a reply sent some other way, such as by phone or from Outlook. */
export async function markAnswered(id: string): Promise<SupportActionResult> {
  const me = admin();
  if (!me) return SIGNED_OUT;
  return attempt("mark answered", async () => {
    const request = await getRequest(id);
    if (!request) return { ok: false, message: "Couldn't find that request." };
    if (request.first_response_at) return { ok: false, message: "This request already has a reply time." };
    await markResponded(id);
    await logActivity({
      kind: "support",
      scopeLockId: request.scope_lock_id,
      actor: "admin",
      body: `Marked ${requestRef(request)} as answered outside the portal`,
      data: { request: id, by: me },
    });
    refreshRequest(id);
    return { ok: true, message: "Marked as answered, as of now." };
  });
}

export async function changeRequestStatus(id: string, status: string): Promise<SupportActionResult> {
  const me = admin();
  if (!me) return SIGNED_OUT;
  if (!isRequestStatus(status)) return { ok: false, message: "Pick a status." };
  return attempt("status", async () => {
    const request = await getRequest(id);
    if (!request) return { ok: false, message: "Couldn't find that request." };
    // Closing a request nobody answered would hide a missed reply.
    if (status === "resolved" && !request.first_response_at) {
      return { ok: false, message: "Reply first, or mark it as answered, then resolve it." };
    }
    await setRequestStatus(id, status);
    await logActivity({
      kind: "support",
      scopeLockId: request.scope_lock_id,
      actor: "admin",
      body: `${requestRef(request)} is now: ${REQUEST_STATUSES[status]}`,
      data: { request: id, by: me },
    });
    refreshRequest(id);
    return { ok: true, message: `Now: ${REQUEST_STATUSES[status]}.` };
  });
}

/** Count this request as one of the plan's improvements this month, or stop. */
export async function countAsImprovement(id: string, count: boolean): Promise<SupportActionResult> {
  if (!admin()) return SIGNED_OUT;
  return attempt("improvement", async () => {
    const request = await getRequest(id);
    if (!request?.managed_plan_id) return { ok: false, message: "Only requests on a plan can count as an improvement." };
    const month = currentMonth();
    await setImprovementMonth(id, count ? month : null);
    refreshRequest(id);
    return { ok: true, message: count ? `Counts towards ${month}.` : "No longer counted." };
  });
}

/** Log a request a client made by email or phone. The clock starts now. */
export async function openForClient(refNo: string, form: { type: string; subject: string; body: string }): Promise<SupportActionResult> {
  const me = admin();
  if (!me) return SIGNED_OUT;
  const subject = (form.subject || "").trim().slice(0, 120);
  const body = (form.body || "").trim().slice(0, 4000);
  if (!subject || !body) return { ok: false, message: "Add a title and the details." };
  if (!isRequestType(form.type) || !PLAN_REQUEST_TYPES.includes(form.type)) return { ok: false, message: "Pick a type." };
  const type = form.type;

  return attempt("open", async () => {
    const deal = await findScopeLock({ refNo });
    if (!deal?.id) return { ok: false, message: "Couldn't find that deal." };
    const plan = (await plansForDeal(deal.id)).find(isLive);
    if (!plan) return { ok: false, message: "This client has no live plan." };
    const request = await createRequest({
      scopeLockId: deal.id, plan, email: deal.email, openedBy: "admin", type, subject, body,
    });
    await logActivity({
      kind: "support",
      scopeLockId: deal.id,
      actor: "admin",
      body: `Opened ${requestRef(request)} for the client: ${subject}`,
      data: { request: request.id, by: me },
    });
    revalidatePath("/admin/support");
    revalidatePath(`/admin/plans/${plan.id}`);
    return { ok: true, message: `Opened ${requestRef(request)}.` };
  });
}

export type TimeForm = { hours: string; category: string; workDate: string; note: string };

/**
 * Log time against a deal. Build and review work is never plan work. Anything
 * else counts against the plan, taken from the request it was for, or else from
 * the deal's live plan. The browser is never asked which plan.
 */
export async function addTime(
  target: { refNo: string; requestId?: string | null },
  form: TimeForm,
): Promise<SupportActionResult> {
  const me = admin();
  if (!me) return SIGNED_OUT;
  const minutes = Math.round(Number(form.hours) * 60);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) {
    return { ok: false, message: "Enter the hours as a number up to 24, such as 0.5." };
  }
  if (!isTimeCategory(form.category)) return { ok: false, message: "Pick a category." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.workDate) || form.workDate > businessToday()) {
    return { ok: false, message: "Pick a date that isn't in the future." };
  }
  const category = form.category;

  return attempt("time", async () => {
    const deal = await findScopeLock({ refNo: target.refNo });
    if (!deal?.id) return { ok: false, message: "Couldn't find that deal." };

    const request = target.requestId ? await getRequest(target.requestId) : null;
    if (target.requestId && request?.scope_lock_id !== deal.id) {
      return { ok: false, message: "That request belongs to a different deal." };
    }

    let planId: string | null = null;
    if (category !== "build" && category !== "review") {
      planId = request ? request.managed_plan_id : (await plansForDeal(deal.id)).find(isLive)?.id || null;
    }

    await logTime({
      scopeLockId: deal.id,
      planId,
      requestId: request?.id || null,
      minutes,
      category,
      workDate: form.workDate,
      note: (form.note || "").trim().slice(0, 500),
      adminEmail: me,
    });
    revalidatePath(`/admin/deals/${encodeURIComponent(target.refNo)}`);
    if (planId) revalidatePath(`/admin/plans/${planId}`);
    if (request) refreshRequest(request.id);
    revalidatePath("/admin/scoreboard");
    return { ok: true, message: planId ? "Logged against the plan." : "Logged against the deal." };
  });
}

/** Save a month's security check. Finishing one needs every item ticked or explained. */
export async function recordCheck(
  planId: string,
  period: string,
  given: Record<string, { done: boolean; note: string }>,
  complete: boolean,
): Promise<SupportActionResult> {
  const me = admin();
  if (!me) return SIGNED_OUT;
  if (!isMonth(period) || period > currentMonth()) return { ok: false, message: "Pick this month or an earlier one." };

  return attempt("security check", async () => {
    const items = checklistItems(given || {});
    const open = items.filter(i => !i.done && !i.note);
    if (complete && open.length) {
      return { ok: false, message: `Tick or explain each item first: ${open.map(i => i.label).join(", ")}.` };
    }
    if ((await checksForPlan(planId)).some(c => c.period === period && c.completed_at)) {
      return { ok: false, message: "That month is already finished and can't be changed." };
    }
    await saveCheck({ planId, period, items, complete, adminEmail: me });
    revalidatePath(`/admin/plans/${planId}`);
    return { ok: true, message: complete ? "Finished. The client can see it now." : "Draft saved." };
  });
}
