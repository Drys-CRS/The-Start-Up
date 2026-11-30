import { addBusinessHours } from "./business-hours";
import { supabase } from "./db";
import { isPlanKey, type PlanRow } from "./managed-plans";
import { BUSINESS_HOURS, PLANS } from "./pricing";
import { CHECKLIST, CHECKLIST_VERSION, type CheckItem } from "./security-checklist";

// Support for managed systems: requests and their reply times, hours worked,
// and the monthly security checks.
//
// Each request stores the reply target that applied when it arrived, so a
// change to a plan never rewrites whether a past reply was on time. Everything
// here throws on failure: telling a client we have their request when it was
// never saved is the one thing this must not do.

export const REQUEST_TYPES = {
  incident: "Something is broken",
  question: "A question",
  change: "A change or improvement",
  defect: "A fault in what you delivered",
} as const;
export type RequestType = keyof typeof REQUEST_TYPES;

/** What a client on a plan can choose. Faults are for the warranty. */
export const PLAN_REQUEST_TYPES: RequestType[] = ["incident", "question", "change"];

export const REQUEST_STATUSES = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting for client",
  resolved: "Resolved",
} as const;
export type RequestStatus = keyof typeof REQUEST_STATUSES;

export const TIME_CATEGORIES = {
  support: "Support",
  improvement: "Improvement",
  security: "Security",
  ops: "Hosting and upkeep",
  review: "Readiness Review",
  build: "Build",
} as const;
export type TimeCategory = keyof typeof TIME_CATEGORIES;

const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === "string" && Object.keys(o).includes(k);
export const isRequestType = (v: unknown): v is RequestType => has(REQUEST_TYPES, v);
export const isRequestStatus = (v: unknown): v is RequestStatus => has(REQUEST_STATUSES, v);
export const isTimeCategory = (v: unknown): v is TimeCategory => has(TIME_CATEGORIES, v);

export type SupportRequest = {
  id: string;
  number: number;
  created_at: string;
  scope_lock_id: string;
  managed_plan_id: string | null;
  requester_email: string;
  opened_by: "customer" | "admin";
  type: RequestType;
  subject: string;
  body: string;
  status: RequestStatus;
  response_target_hours: number | null;
  response_due_at: string | null;
  first_response_at: string | null;
  resolved_at: string | null;
  improvement_month: string | null;
};

const REQUEST_FIELDS =
  "id, number, created_at, scope_lock_id, managed_plan_id, requester_email, opened_by, type, subject, body, status, " +
  "response_target_hours, response_due_at, first_response_at, resolved_at, improvement_month";

export const requestRef = (r: { number: number }) => `SR-${r.number}`;

/** Answered late, or not answered and past due. */
export function isLate(r: SupportRequest, now: number = Date.now()): boolean {
  if (!r.response_due_at) return false;
  const answered = r.first_response_at ? Date.parse(r.first_response_at) : null;
  if (answered === null && r.status === "resolved") return false;
  return (answered ?? now) > Date.parse(r.response_due_at);
}

/** Still waiting for our first reply. */
export const needsReply = (r: SupportRequest) => !r.first_response_at && r.status !== "resolved";

/** The current month on the business's calendar, as yyyy-mm. */
export function currentMonth(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_HOURS.timeZone, year: "numeric", month: "2-digit" }).formatToParts(at);
  return `${parts.find(p => p.type === "year")!.value}-${parts.find(p => p.type === "month")!.value}`;
}

/** Today's date on the business's calendar, as yyyy-mm-dd. */
export const businessToday = (at: Date = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_HOURS.timeZone }).format(at);

export const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** A due time in the business's own time zone, named so nobody has to guess. */
export const dueLabel = (isoTime: string): string =>
  new Date(isoTime).toLocaleString("en-US", {
    timeZone: BUSINESS_HOURS.timeZone,
    weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  });

function db() {
  const client = supabase();
  if (!client) throw new Error("Supabase is not configured");
  return client;
}

// ── Requests ─────────────────────────────────────────────────────────────────

export async function createRequest(input: {
  scopeLockId: string;
  /** Null for a fault reported under warranty, which has no reply target. */
  plan: PlanRow | null;
  email: string;
  openedBy: "customer" | "admin";
  type: RequestType;
  subject: string;
  body: string;
}): Promise<SupportRequest> {
  const now = new Date();
  const hours = input.plan && isPlanKey(input.plan.tier) ? PLANS[input.plan.tier].responseHours : null;

  const { data, error } = await db()
    .from("support_requests")
    .insert({
      created_at: now.toISOString(),
      scope_lock_id: input.scopeLockId,
      managed_plan_id: input.plan?.id || null,
      requester_email: input.email,
      opened_by: input.openedBy,
      type: input.type,
      subject: input.subject,
      body: input.body,
      status: "open",
      response_target_hours: hours,
      response_due_at: hours ? addBusinessHours(now, hours).toISOString() : null,
    })
    .select(REQUEST_FIELDS)
    .single();
  if (error) throw error;
  return data as unknown as SupportRequest;
}

export async function requestsForDeal(scopeLockId: string, limit = 50): Promise<SupportRequest[]> {
  const { data, error } = await db()
    .from("support_requests")
    .select(REQUEST_FIELDS)
    .eq("scope_lock_id", scopeLockId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []) as unknown as SupportRequest[];
}

export type RequestWithDeal = SupportRequest & {
  refNo: string | null;
  company: string | null;
  tier: string | null;
};

const withDeal = (row: any): RequestWithDeal => {
  const { scope_locks, managed_plans, ...request } = row;
  return { ...request, refNo: scope_locks?.ref_no || null, company: scope_locks?.company || null, tier: managed_plans?.tier || null };
};

const JOINED = `${REQUEST_FIELDS}, scope_locks(ref_no, company), managed_plans(tier)`;

export async function listRequests(opts: { resolved: boolean }): Promise<RequestWithDeal[]> {
  let query = db().from("support_requests").select(JOINED);
  query = opts.resolved
    ? query.eq("status", "resolved").order("resolved_at", { ascending: false, nullsFirst: false })
    : query.neq("status", "resolved").order("response_due_at", { ascending: true, nullsFirst: false });
  const { data, error } = await query.limit(200);
  if (error) throw error;
  return ((data || []) as any[]).map(withDeal);
}

export async function getRequest(id: string): Promise<RequestWithDeal | null> {
  const { data, error } = await db().from("support_requests").select(JOINED).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? withDeal(data) : null;
}

/** Record our first reply. Later replies leave the original time alone. */
export async function markResponded(id: string, at: Date = new Date()): Promise<void> {
  const { error } = await db()
    .from("support_requests")
    .update({ first_response_at: at.toISOString(), updated_at: at.toISOString() })
    .eq("id", id)
    .is("first_response_at", null);
  if (error) throw error;
}

export async function setRequestStatus(id: string, status: RequestStatus): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await db()
    .from("support_requests")
    .update({ status, resolved_at: status === "resolved" ? now : null, updated_at: now })
    .eq("id", id);
  if (error) throw error;
}

/** Count a request against a month's improvements, or stop counting it. */
export async function setImprovementMonth(id: string, month: string | null): Promise<void> {
  const { error } = await db()
    .from("support_requests")
    .update({ improvement_month: month, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function improvementsUsed(planId: string, month: string = currentMonth()): Promise<number> {
  const { data, error } = await db()
    .from("support_requests")
    .select("id")
    .eq("managed_plan_id", planId)
    .eq("improvement_month", month);
  if (error) throw error;
  return (data || []).length;
}

export const improvementsIncluded = (plan: { tier: string }): number =>
  isPlanKey(plan.tier) ? PLANS[plan.tier].improvementsPerMonth : 0;

/**
 * Requests due by `before` that nobody has answered and nobody has been warned
 * about. Claims each one as it goes, so overlapping runs cannot both warn.
 */
export async function claimUnansweredDue(before: Date): Promise<RequestWithDeal[]> {
  const { data, error } = await db()
    .from("support_requests")
    .select(JOINED)
    .neq("status", "resolved")
    .is("first_response_at", null)
    .is("due_warned_at", null)
    .lte("response_due_at", before.toISOString())
    .limit(50);
  if (error) throw error;

  const claimed: RequestWithDeal[] = [];
  for (const row of (data || []) as any[]) {
    const won = await db()
      .from("support_requests")
      .update({ due_warned_at: new Date().toISOString() })
      .eq("id", row.id)
      .is("due_warned_at", null)
      .select("id");
    if (won.error) throw won.error;
    if ((won.data || []).length) claimed.push(withDeal(row));
  }
  return claimed;
}

/** Let a warning go out again, because sending it failed. */
export async function releaseWarning(id: string): Promise<void> {
  const { error } = await db().from("support_requests").update({ due_warned_at: null }).eq("id", id);
  if (error) throw error;
}

// ── Hours ────────────────────────────────────────────────────────────────────

export type TimeEntry = {
  id: string;
  created_at: string;
  work_date: string;
  minutes: number;
  category: TimeCategory;
  note: string | null;
  admin_email: string;
  scope_lock_id: string;
  managed_plan_id: string | null;
  support_request_id: string | null;
};

const TIME_FIELDS =
  "id, created_at, work_date, minutes, category, note, admin_email, scope_lock_id, managed_plan_id, support_request_id";

export async function logTime(input: {
  scopeLockId: string;
  planId?: string | null;
  requestId?: string | null;
  minutes: number;
  category: TimeCategory;
  workDate: string;
  note: string;
  adminEmail: string;
}): Promise<void> {
  const { error } = await db().from("time_entries").insert({
    scope_lock_id: input.scopeLockId,
    managed_plan_id: input.planId || null,
    support_request_id: input.requestId || null,
    minutes: input.minutes,
    category: input.category,
    work_date: input.workDate,
    note: input.note || null,
    admin_email: input.adminEmail,
  });
  if (error) throw error;
}

export async function timeForDeal(scopeLockId: string): Promise<TimeEntry[]> {
  const { data, error } = await db()
    .from("time_entries")
    .select(TIME_FIELDS)
    .eq("scope_lock_id", scopeLockId)
    .order("work_date", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data || []) as unknown as TimeEntry[];
}

export const hoursLabel = (minutes: number): string => `${(minutes / 60).toFixed(minutes % 60 ? 2 : 0)}h`;

// ── Monthly security checks ──────────────────────────────────────────────────

export type SecurityCheck = {
  id: string;
  managed_plan_id: string;
  period: string;
  checklist_version: string;
  items: CheckItem[];
  notes: string | null;
  completed_at: string | null;
  completed_by: string | null;
};

export async function checksForPlan(planId: string): Promise<SecurityCheck[]> {
  const { data, error } = await db()
    .from("security_checks")
    .select("id, managed_plan_id, period, checklist_version, items, notes, completed_at, completed_by")
    .eq("managed_plan_id", planId)
    .order("period", { ascending: false });
  if (error) throw error;
  return (data || []) as unknown as SecurityCheck[];
}

/** Today's checklist, with any answers already given. Built from our own list,
 *  so a form can only ever change the ticks and the notes. */
export function checklistItems(given: Record<string, { done?: unknown; note?: unknown }>): CheckItem[] {
  return CHECKLIST.map(({ key, label }) => ({
    key,
    label,
    done: given[key]?.done === true,
    note: typeof given[key]?.note === "string" ? (given[key].note as string).trim().slice(0, 500) : "",
  }));
}

export async function saveCheck(input: {
  planId: string;
  period: string;
  items: CheckItem[];
  complete: boolean;
  adminEmail: string;
}): Promise<void> {
  // A finished record is evidence we have shown the client, so it is never edited.
  const existing = (await checksForPlan(input.planId)).find(c => c.period === input.period);
  if (existing?.completed_at) throw new Error("That month is already complete.");

  const { error } = await db()
    .from("security_checks")
    .upsert(
      {
        managed_plan_id: input.planId,
        period: input.period,
        checklist_version: CHECKLIST_VERSION,
        items: input.items,
        completed_at: input.complete ? new Date().toISOString() : null,
        completed_by: input.complete ? input.adminEmail : null,
      },
      { onConflict: "managed_plan_id,period" },
    );
  if (error) throw error;
}
