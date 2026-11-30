import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PLAN_FIELDS, isLive, type PlanRow } from "./managed-plans";

// Read queries behind the admin portal. Separate from lib/db.ts (which is the
// write-through path used by the funnel) because these run at request time inside
// server components and are allowed to throw: an admin page showing an error is
// fine, whereas a customer submission failing is not.

const URL = process.env.SUPABASE_URL || "";
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

let cached: SupabaseClient | null = null;

export const portalConfigured = (): boolean => !!(URL && KEY);

function client(): SupabaseClient {
  if (!portalConfigured()) throw new Error("Supabase is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
  if (!cached) cached = createClient(URL, KEY, { auth: { persistSession: false } });
  return cached;
}

const sinceDays = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

async function countRows(table: string, build: (q: any) => any): Promise<number> {
  const q = build(client().from(table).select("*", { count: "exact", head: true }));
  const { count, error } = await q;
  if (error) throw error;
  return count || 0;
}

// ── Dashboard ───────────────────────────────────────────────────────────────

export type Dashboard = {
  leads7: number;
  leads30: number;
  plans7: number;
  plans30: number;
  signed30: number;
  paid30: number;
  revenue30Cents: number;
  emailFailures7: number;
  inboundTotal: number;
  byStage: { stage: string; count: number }[];
  recent: ActivityRow[];
};

export type ActivityRow = {
  id: string;
  created_at: string;
  kind: string;
  body: string;
  actor: string | null;
  scope_lock_id: string | null;
  lead_id: string | null;
};

export async function getDashboard(): Promise<Dashboard> {
  const d7 = sinceDays(7);
  const d30 = sinceDays(30);

  const [leads7, leads30, plans7, plans30, signed30, emailFailures7, inboundTotal] = await Promise.all([
    countRows("leads", q => q.gte("created_at", d7)),
    countRows("leads", q => q.gte("created_at", d30)),
    countRows("scope_locks", q => q.eq("kind", "build").gte("created_at", d7)),
    countRows("scope_locks", q => q.eq("kind", "build").gte("created_at", d30)),
    countRows("scope_locks", q => q.gte("signed_at", d30)),
    countRows("emails", q => q.gte("created_at", d7).in("status", ["failed", "bounced", "complained"])),
    countRows("emails", q => q.eq("direction", "inbound")),
  ]);

  const { data: paymentRows, error: payErr } = await client()
    .from("payments")
    .select("amount_cents")
    .gte("created_at", d30);
  if (payErr) throw payErr;

  const { data: stageRows, error: stageErr } = await client().from("scope_locks").select("stage");
  if (stageErr) throw stageErr;

  const tally = new Map<string, number>();
  for (const row of stageRows || []) {
    const stage = (row as any).stage || "Unknown";
    tally.set(stage, (tally.get(stage) || 0) + 1);
  }

  const { data: recent, error: recentErr } = await client()
    .from("activity_log")
    .select("id, created_at, kind, body, actor, scope_lock_id, lead_id")
    .order("created_at", { ascending: false })
    .limit(15);
  if (recentErr) throw recentErr;

  return {
    leads7,
    leads30,
    plans7,
    plans30,
    signed30,
    paid30: (paymentRows || []).length,
    revenue30Cents: (paymentRows || []).reduce((sum, r: any) => sum + (r.amount_cents || 0), 0),
    emailFailures7,
    inboundTotal,
    byStage: [...tally.entries()].map(([stage, count]) => ({ stage, count })).sort((a, b) => b.count - a.count),
    recent: (recent || []) as unknown as ActivityRow[],
  };
}

// ── Leads ───────────────────────────────────────────────────────────────────

export type LeadRow = {
  id: string;
  created_at: string;
  kind: string;
  company: string | null;
  email: string;
  industry: string | null;
  annual_leak: number | null;
  currency: string | null;
  source: string | null;
  followups: string | null;
  unsubscribed_at: string | null;
  monday_item_id: string | null;
};

export async function listLeads(limit = 200): Promise<LeadRow[]> {
  const { data, error } = await client()
    .from("leads")
    .select("id, created_at, kind, company, email, industry, annual_leak, currency, source, followups, unsubscribed_at, monday_item_id")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []) as unknown as LeadRow[];
}

// ── Deals ───────────────────────────────────────────────────────────────────

export type DealRow = {
  id: string;
  created_at: string;
  ref_no: string;
  kind: "build" | "review";
  vertical: string | null;
  company: string | null;
  contact: string | null;
  email: string;
  tier: string | null;
  stage: string;
  stage_changed_at: string | null;
  signed_at: string | null;
  signature_name: string | null;
  deposit_paid_at: string | null;
  delivered_at: string | null;
  amount_usd: number | null;
  plan_tier: string | null;
  plan_price_usd: number | null;
  warranty_ends_at: string | null;
  monthly_tools_usd: number | null;
  followups: string | null;
  unsubscribed_at: string | null;
  monday_item_id: string | null;
  goal: string | null;
  bottleneck: string | null;
  workflow: string | null;
  musthaves: string | null;
  integrations: string | null;
  start_date: string | null;
};

const DEAL_FIELDS =
  "id, created_at, ref_no, kind, vertical, company, contact, email, tier, stage, stage_changed_at, signed_at, signature_name, " +
  "deposit_paid_at, delivered_at, amount_usd, plan_tier, plan_price_usd, warranty_ends_at, monthly_tools_usd, followups, unsubscribed_at, monday_item_id, " +
  "goal, bottleneck, workflow, musthaves, integrations, start_date";

export async function listDeals(limit = 200): Promise<DealRow[]> {
  const { data, error } = await client()
    .from("scope_locks")
    .select(DEAL_FIELDS)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []) as unknown as DealRow[];
}

// ── Managed Systems plans ───────────────────────────────────────────────────

export type PlanListRow = PlanRow & { refNo: string | null; company: string | null };

export async function listPlans(limit = 500): Promise<PlanListRow[]> {
  const { data, error } = await client()
    .from("managed_plans")
    .select(`${PLAN_FIELDS}, scope_locks(ref_no, company)`)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data || []) as any[]).map(({ scope_locks, ...plan }) => ({
    ...plan,
    refNo: scope_locks?.ref_no || null,
    company: scope_locks?.company || null,
  }));
}

// ── The 30-day test ─────────────────────────────────────────────────────────

export type Scoreboard = {
  days: number;
  existingOnPlan: number;
  deliveredBuilds: number;
  reviewsSold: number;
  reviewsConverted: number;
  planMinutes: number;
  clients: {
    planId: string; refNo: string | null; company: string; tier: string;
    amountCents: number; minutes: number; days: number;
  }[];
  reviews: {
    dealId: string; refNo: string | null; company: string;
    amountCents: number; minutes: number; converted: boolean;
  }[];
};

const DAY_MS = 86_400_000;

/** The test's numbers since `from` (yyyy-mm-dd). */
export async function getScoreboard(from: string): Promise<Scoreboard> {
  // Midnight in US Central, give or take the hour that daylight saving moves it.
  const start = Date.parse(`${from}T06:00:00Z`);
  const startIso = new Date(start).toISOString();

  const [plans, planPaid, reviewPaid, planTime, deliveredBuilds] = await Promise.all([
    listPlans(),
    client().from("payments").select("managed_plan_id").eq("kind", "plan").limit(5000),
    client()
      .from("payments")
      .select("scope_lock_id, amount_cents, scope_locks(ref_no, company, email)")
      .eq("kind", "full")
      .gte("created_at", startIso)
      .limit(1000),
    client().from("time_entries").select("managed_plan_id, minutes").gte("work_date", from).limit(5000),
    countRows("scope_locks", q => q.eq("kind", "build").not("delivered_at", "is", null)),
  ]);
  if (planPaid.error) throw planPaid.error;
  if (reviewPaid.error) throw reviewPaid.error;
  if (planTime.error) throw planTime.error;

  const paidIds = new Set(((planPaid.data || []) as any[]).map(p => p.managed_plan_id));
  const paid = plans.filter(p => paidIds.has(p.id));
  const began = (p: PlanRow) => Date.parse(p.started_at || p.created_at);

  const minutesByPlan = new Map<string, number>();
  for (const t of (planTime.data || []) as any[]) {
    if (t.managed_plan_id) minutesByPlan.set(t.managed_plan_id, (minutesByPlan.get(t.managed_plan_id) || 0) + t.minutes);
  }

  const now = Date.now();
  const clients = paid
    // A plan that stopped before the test began says nothing about it.
    .filter(p => isLive(p) || (p.canceled_at ? Date.parse(p.canceled_at) >= start : false))
    .map(p => {
      const end = !isLive(p) && p.canceled_at ? Date.parse(p.canceled_at) : now;
      return {
        planId: p.id,
        refNo: p.refNo,
        company: p.company || p.email,
        tier: p.tier,
        amountCents: p.amount_cents,
        minutes: minutesByPlan.get(p.id) || 0,
        days: Math.max(1, Math.round((end - Math.max(start, began(p))) / DAY_MS)),
      };
    });

  // One row per review, even if a deal was somehow paid for twice.
  const sold = new Map<string, any>();
  for (const r of (reviewPaid.data || []) as any[]) if (r.scope_lock_id) sold.set(r.scope_lock_id, r);

  const minutesByReview = new Map<string, number>();
  if (sold.size) {
    const { data, error } = await client()
      .from("time_entries")
      .select("scope_lock_id, minutes")
      .eq("category", "review")
      .in("scope_lock_id", [...sold.keys()])
      .limit(5000);
    if (error) throw error;
    for (const t of (data || []) as any[]) {
      minutesByReview.set(t.scope_lock_id, (minutesByReview.get(t.scope_lock_id) || 0) + t.minutes);
    }
  }

  const reviews = [...sold.entries()].map(([dealId, r]) => ({
    dealId,
    refNo: r.scope_locks?.ref_no || null,
    company: r.scope_locks?.company || r.scope_locks?.email || "Unknown",
    amountCents: r.amount_cents || 0,
    minutes: minutesByReview.get(dealId) || 0,
    converted: paid.some(p => p.scope_lock_id === dealId),
  }));

  return {
    days: Math.max(1, Math.ceil((now - start) / DAY_MS)),
    existingOnPlan: new Set(paid.filter(p => p.source === "existing" && began(p) >= start).map(p => p.scope_lock_id)).size,
    deliveredBuilds,
    reviewsSold: reviews.length,
    reviewsConverted: reviews.filter(r => r.converted).length,
    planMinutes: clients.reduce((sum, c) => sum + c.minutes, 0),
    clients,
    reviews,
  };
}

export type EmailRow = {
  id: string;
  created_at: string;
  sent_at: string | null;
  direction: string;
  provider: string;
  from_address: string | null;
  to_addresses: string[] | null;
  subject: string | null;
  template: string | null;
  status: string | null;
  status_at: string | null;
  conversation_id: string | null;
  scope_lock_id: string | null;
};

export type PaymentRow = {
  id: string;
  created_at: string;
  kind: string;
  amount_cents: number | null;
  currency: string | null;
  status: string | null;
  customer_email: string | null;
  stripe_session_id: string | null;
  stripe_invoice_id: string | null;
};

export type DealDetail = {
  deal: DealRow;
  timeline: ActivityRow[];
  emails: EmailRow[];
  payments: PaymentRow[];
};

const EMAIL_FIELDS =
  "id, created_at, sent_at, direction, provider, from_address, to_addresses, subject, template, status, status_at, conversation_id, scope_lock_id";

export async function getDeal(refNo: string): Promise<DealDetail | null> {
  const { data: deal, error } = await client().from("scope_locks").select(DEAL_FIELDS).eq("ref_no", refNo).maybeSingle();
  if (error) throw error;
  if (!deal) return null;

  const dealId = (deal as any).id as string;
  const [timeline, emails, payments] = await Promise.all([
    client()
      .from("activity_log")
      .select("id, created_at, kind, body, actor, scope_lock_id, lead_id")
      .eq("scope_lock_id", dealId)
      .order("created_at", { ascending: false }),
    client().from("emails").select(EMAIL_FIELDS).eq("scope_lock_id", dealId).order("created_at", { ascending: false }),
    client()
      .from("payments")
      .select("id, created_at, kind, amount_cents, currency, status, customer_email, stripe_session_id, stripe_invoice_id")
      .eq("scope_lock_id", dealId)
      .order("created_at", { ascending: false }),
  ]);
  if (timeline.error) throw timeline.error;
  if (emails.error) throw emails.error;
  if (payments.error) throw payments.error;

  return {
    deal: deal as unknown as DealRow,
    timeline: (timeline.data || []) as unknown as ActivityRow[],
    emails: (emails.data || []) as unknown as EmailRow[],
    payments: (payments.data || []) as unknown as PaymentRow[],
  };
}

// ── Inbox ───────────────────────────────────────────────────────────────────

export type InboxRow = {
  id: string;
  at: string;
  from: string | null;
  subject: string | null;
  preview: string;
  conversationId: string | null;
  dealRef: string | null;
  dealCompany: string | null;
  matched: boolean;
  replied: boolean;
};

// Inbound mail, newest first, each marked as answered or waiting. "Answered" means
// something went out in the same Outlook conversation after it arrived — which covers
// replies sent from the portal and from Outlook, since both land in Sent Items.
//
// `matched` is false for mail that belongs to no lead or deal: vendor notifications,
// newsletters, spam. Those are kept (a bounce notice can matter) but can be hidden.
export async function listInbox(
  opts: { unansweredOnly?: boolean; hideUnmatched?: boolean; limit?: number } = {},
): Promise<InboxRow[]> {
  const limit = opts.limit || 100;

  const [inbound, outbound] = await Promise.all([
    client()
      .from("emails")
      .select("id, sent_at, created_at, from_address, subject, body_text, conversation_id, scope_lock_id, lead_id, scope_locks(ref_no, company)")
      .eq("direction", "inbound")
      .order("sent_at", { ascending: false, nullsFirst: false })
      .limit(limit),
    client()
      .from("emails")
      .select("conversation_id, sent_at")
      .eq("direction", "outbound")
      .not("conversation_id", "is", null)
      .order("sent_at", { ascending: false, nullsFirst: false })
      .limit(500),
  ]);
  if (inbound.error) throw inbound.error;
  if (outbound.error) throw outbound.error;

  // Latest outbound message per conversation, so "replied" means replied *after* this one.
  const lastReply = new Map<string, number>();
  for (const o of (outbound.data || []) as any[]) {
    const key = o.conversation_id as string;
    const at = Date.parse(o.sent_at || "") || 0;
    if (!lastReply.has(key) || at > (lastReply.get(key) || 0)) lastReply.set(key, at);
  }

  const rows: InboxRow[] = ((inbound.data || []) as any[]).map(e => {
    const at = e.sent_at || e.created_at;
    const deal = e.scope_locks || null;
    return {
      id: e.id,
      at,
      from: e.from_address,
      subject: e.subject,
      preview: (e.body_text || "").replace(/\s+/g, " ").trim().slice(0, 160),
      conversationId: e.conversation_id,
      dealRef: deal?.ref_no || null,
      dealCompany: deal?.company || null,
      matched: !!(e.scope_lock_id || e.lead_id),
      replied: e.conversation_id ? (lastReply.get(e.conversation_id) || 0) > (Date.parse(at || "") || 0) : false,
    };
  });

  return rows.filter(r => (opts.unansweredOnly ? !r.replied : true)).filter(r => (opts.hideUnmatched ? r.matched : true));
}

// ── Email log ───────────────────────────────────────────────────────────────

export async function listEmails(
  opts: { limit?: number; problemsOnly?: boolean; direction?: "inbound" | "outbound" } = {},
): Promise<EmailRow[]> {
  let query = client()
    .from("emails")
    .select(EMAIL_FIELDS)
    .order("created_at", { ascending: false })
    .limit(opts.limit || 200);
  if (opts.problemsOnly) query = query.in("status", ["failed", "bounced", "complained"]);
  if (opts.direction) query = query.eq("direction", opts.direction);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as unknown as EmailRow[];
}

/** One message with its body, for the thread view. */
export type EmailMessage = EmailRow & {
  provider_id: string | null;
  message_id: string | null;
  body_text: string | null;
  body_html: string | null;
};

const MESSAGE_FIELDS = `${EMAIL_FIELDS}, provider_id, message_id, body_text, body_html`;

export async function getEmail(id: string): Promise<EmailMessage | null> {
  const { data, error } = await client().from("emails").select(MESSAGE_FIELDS).eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as unknown as EmailMessage) || null;
}

/**
 * Everything in the same conversation, oldest first, so it reads like a thread.
 *
 * Falls back to the single message when there is no conversation id: Resend
 * sends ours without one, and a thread of one is still a thread.
 */
export async function getThread(id: string): Promise<EmailMessage[]> {
  const first = await getEmail(id);
  if (!first) return [];
  if (!first.conversation_id) return [first];

  const { data, error } = await client()
    .from("emails")
    .select(MESSAGE_FIELDS)
    .eq("conversation_id", first.conversation_id)
    .order("created_at", { ascending: true });
  if (error) throw error;

  const rows = (data as unknown as EmailMessage[]) || [];
  return rows.length ? rows : [first];
}
