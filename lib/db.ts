import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { dealKind } from "./links";

// Server-only mirror of the funnel into Postgres (Supabase), which backs the admin
// portal: submissions, the process timeline, payments, and the email log.
// Monday.com stays the team's board and the source of truth for stage changes.
//
// Every helper here swallows its own errors and returns null on failure. A database
// problem must never break a customer's submission, signature, or payment — the
// portal catching up late is always better than a lost sale.

const URL = process.env.SUPABASE_URL || "";
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

let cached: SupabaseClient | null = null;

export const dbConfigured = (): boolean => !!(URL && KEY);

function db(): SupabaseClient | null {
  if (!dbConfigured()) return null;
  if (!cached) cached = createClient(URL, KEY, { auth: { persistSession: false } });
  return cached;
}

function fail(what: string, error: unknown): null {
  console.error(`db: ${what} failed`, error);
  return null;
}

// For helpers that answer true or false. They used to return !fail(), and since
// fail() returns null, that reported every failed save as a success.
function failed(what: string, error: unknown): false {
  fail(what, error);
  return false;
}

// ── Leads (calculator + homepage tailor) ─────────────────────────────────────

export type LeadInput = {
  kind: "calculator" | "tailor";
  email?: string | null;
  company?: string | null;
  industry?: string | null;
  currency?: string | null;
  monthlyLeads?: number | null;
  avgDealValue?: number | null;
  closeRate?: number | null;
  responseTime?: string | null;
  annualLeak?: number | null;
  source?: string | null;
  mondayItemId?: string | null;
  raw?: unknown;
  // Backfilled rows keep their original Monday timestamp instead of "now".
  createdAt?: string | null;
};

// Each submission is its own row: the same person running the calculator twice is
// two responses, and the portal shows both.
export async function recordLead(input: LeadInput): Promise<string | null> {
  const client = db();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("leads")
      .insert({
        ...(input.createdAt ? { created_at: input.createdAt } : {}),
        kind: input.kind,
        email: input.email || "",
        company: input.company || null,
        industry: input.industry || null,
        currency: input.currency || "USD",
        monthly_leads: input.monthlyLeads ?? null,
        avg_deal_value: input.avgDealValue ?? null,
        close_rate: input.closeRate ?? null,
        response_time: input.responseTime || null,
        annual_leak: input.annualLeak ?? null,
        source: input.source || input.kind,
        monday_item_id: input.mondayItemId || null,
        raw: input.raw ?? null,
      })
      .select("id")
      .single();
    if (error) return fail("recordLead", error);
    return data?.id ?? null;
  } catch (e) {
    return fail("recordLead", e);
  }
}

// ── Scope Locks (Build Plans / deals) ───────────────────────────────────────

export type ScopeLockInput = {
  refNo: string;
  email: string;
  company?: string | null;
  contact?: string | null;
  tier?: string | null;
  currency?: string | null;
  goal?: string | null;
  bottleneck?: string | null;
  workflow?: string | null;
  musthaves?: string | null;
  integrations?: string | null;
  startDate?: string | null;
  stage?: string | null;
  mondayItemId?: string | null;
  vertical?: string | null;
  // Set here only when the customer accepts the price and terms on submitting,
  // which is how a review works. A build saves them when it is signed.
  amountUsd?: number;
  termsVersion?: string;
  // The plan picked with a build. Its price is saved when they sign.
  planTier?: string;
  raw?: unknown;
  // Backfilled rows keep their original Monday timestamp instead of "now".
  createdAt?: string | null;
};

export async function recordScopeLock(input: ScopeLockInput): Promise<string | null> {
  const client = db();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("scope_locks")
      .upsert(
        {
          ...(input.createdAt ? { created_at: input.createdAt } : {}),
          ref_no: input.refNo,
          email: input.email,
          company: input.company || null,
          contact: input.contact || null,
          tier: input.tier || null,
          kind: dealKind(input.tier),
          ...(input.vertical ? { vertical: input.vertical } : {}),
          ...(input.amountUsd ? { amount_usd: input.amountUsd } : {}),
          ...(input.termsVersion ? { terms_version: input.termsVersion } : {}),
          ...(input.planTier ? { plan_tier: input.planTier } : {}),
          currency: input.currency || "USD",
          goal: input.goal || null,
          bottleneck: input.bottleneck || null,
          workflow: input.workflow || null,
          musthaves: input.musthaves || null,
          integrations: input.integrations || null,
          start_date: input.startDate || null,
          stage: input.stage || "New",
          stage_changed_at: new Date().toISOString(),
          monday_item_id: input.mondayItemId || null,
          raw: input.raw ?? null,
        },
        { onConflict: "ref_no" },
      )
      .select("id")
      .single();
    if (error) return fail("recordScopeLock", error);
    return data?.id ?? null;
  } catch (e) {
    return fail("recordScopeLock", e);
  }
}

// Find a deal by whichever identifier the caller has. The Stripe webhook only knows
// the Monday item id; the sign route and status page know the ref.
export async function findScopeLock(by: { mondayItemId?: string | null; refNo?: string | null }) {
  const client = db();
  if (!client) return null;
  try {
    let query = client.from("scope_locks").select("id, ref_no, email, company, tier, stage, monday_item_id, amount_usd, delivered_at, warranty_ends_at, plan_tier").limit(1);
    if (by.mondayItemId) query = query.eq("monday_item_id", by.mondayItemId);
    else if (by.refNo) query = query.eq("ref_no", by.refNo);
    else return null;
    const { data, error } = await query.maybeSingle();
    if (error) return fail("findScopeLock", error);
    return data;
  } catch (e) {
    return fail("findScopeLock", e);
  }
}

export type ScopeLockPatch = {
  stage?: string;
  signedAt?: string;
  signatureName?: string;
  depositPaidAt?: string;
  deliveredAt?: string;
  followups?: string;
  unsubscribedAt?: string;
  amountUsd?: number;
  termsVersion?: string;
  planTier?: string;
  planPriceUsd?: number;
  warrantyEndsAt?: string;
  monthlyToolsUsd?: number;
};

export async function updateScopeLock(id: string, patch: ScopeLockPatch): Promise<boolean> {
  const client = db();
  if (!client || !id) return false;
  const row: Record<string, unknown> = {};
  if (patch.stage !== undefined) {
    row.stage = patch.stage;
    row.stage_changed_at = new Date().toISOString();
  }
  if (patch.signedAt !== undefined) row.signed_at = patch.signedAt;
  if (patch.signatureName !== undefined) row.signature_name = patch.signatureName;
  if (patch.depositPaidAt !== undefined) row.deposit_paid_at = patch.depositPaidAt;
  if (patch.deliveredAt !== undefined) row.delivered_at = patch.deliveredAt;
  if (patch.followups !== undefined) row.followups = patch.followups;
  if (patch.unsubscribedAt !== undefined) row.unsubscribed_at = patch.unsubscribedAt;
  if (patch.amountUsd !== undefined) row.amount_usd = patch.amountUsd;
  if (patch.termsVersion !== undefined) row.terms_version = patch.termsVersion;
  if (patch.planTier !== undefined) row.plan_tier = patch.planTier;
  if (patch.planPriceUsd !== undefined) row.plan_price_usd = patch.planPriceUsd;
  if (patch.warrantyEndsAt !== undefined) row.warranty_ends_at = patch.warrantyEndsAt;
  if (patch.monthlyToolsUsd !== undefined) row.monthly_tools_usd = patch.monthlyToolsUsd;
  if (!Object.keys(row).length) return false;
  try {
    const { error } = await client.from("scope_locks").update(row).eq("id", id);
    if (error) return failed("updateScopeLock", error);
    return true;
  } catch (e) {
    return failed("updateScopeLock", e);
  }
}

// ── Timeline ────────────────────────────────────────────────────────────────

export type ActivityInput = {
  kind: string; // submitted | emailed | signed | payment | stage_change | follow_up | agent_run | ...
  body: string; // one human-readable line, shown in the portal timeline
  scopeLockId?: string | null;
  leadId?: string | null;
  projectId?: string | null;
  actor?: "system" | "customer" | "admin";
  data?: unknown;
};

export async function logActivity(input: ActivityInput): Promise<string | null> {
  const client = db();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("activity_log")
      .insert({
        kind: input.kind,
        body: input.body,
        scope_lock_id: input.scopeLockId || null,
        lead_id: input.leadId || null,
        project_id: input.projectId || null,
        actor: input.actor || "system",
        data: input.data ?? null,
      })
      .select("id")
      .single();
    if (error) return fail("logActivity", error);
    return data?.id ?? null;
  } catch (e) {
    return fail("logActivity", e);
  }
}

// ── Email log ───────────────────────────────────────────────────────────────

export type EmailInput = {
  direction: "outbound" | "inbound";
  provider?: "resend" | "graph";
  providerId?: string | null;
  messageId?: string | null;
  conversationId?: string | null;
  fromAddress?: string | null;
  to: string[];
  subject?: string | null;
  template?: string | null;
  bodyHtml?: string | null;
  bodyText?: string | null;
  status?: string | null;
  sentAt?: string | null;
  scopeLockId?: string | null;
  leadId?: string | null;
  raw?: unknown;
};

export async function logEmail(input: EmailInput): Promise<string | null> {
  const client = db();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("emails")
      .upsert(
        {
          direction: input.direction,
          provider: input.provider || "resend",
          provider_id: input.providerId || null,
          message_id: input.messageId || null,
          conversation_id: input.conversationId || null,
          from_address: input.fromAddress || null,
          to_addresses: input.to,
          subject: input.subject || null,
          template: input.template || null,
          body_html: input.bodyHtml || null,
          body_text: input.bodyText || null,
          status: input.status || (input.direction === "inbound" ? "received" : "sent"),
          status_at: new Date().toISOString(),
          sent_at: input.sentAt || new Date().toISOString(),
          scope_lock_id: input.scopeLockId || null,
          lead_id: input.leadId || null,
          raw: input.raw ?? null,
        },
        { onConflict: "provider,provider_id", ignoreDuplicates: false },
      )
      .select("id")
      .single();
    if (error) return fail("logEmail", error);
    return data?.id ?? null;
  } catch (e) {
    return fail("logEmail", e);
  }
}

export type UpdatedEmail = {
  id: string;
  scope_lock_id: string | null;
  lead_id: string | null;
  subject: string | null;
  to_addresses: string[] | null;
};

// Delivery outcome from a Resend webhook (delivered, bounced, complained, opened…).
// Returns the affected row so the caller can, for example, record a bounce on the
// deal's timeline. Null when no matching message is stored.
export async function updateEmailStatus(opts: {
  provider?: "resend" | "graph";
  providerId: string;
  status: string;
  statusAt?: string;
  raw?: unknown;
}): Promise<UpdatedEmail | null> {
  const client = db();
  if (!client || !opts.providerId) return null;
  try {
    const { data, error } = await client
      .from("emails")
      .update({
        status: opts.status,
        status_at: opts.statusAt || new Date().toISOString(),
        raw: opts.raw ?? undefined,
      })
      .eq("provider", opts.provider || "resend")
      .eq("provider_id", opts.providerId)
      .select("id, scope_lock_id, lead_id, subject, to_addresses")
      .maybeSingle();
    if (error) return fail("updateEmailStatus", error);
    return (data as any) || null;
  } catch (e) {
    return fail("updateEmailStatus", e);
  }
}

// ── Payments ────────────────────────────────────────────────────────────────

export type PaymentInput = {
  stripeSessionId: string;
  kind: string; // deposit | mvp | balance | full | monthly
  scopeLockId?: string | null;
  mondayItemId?: string | null;
  amountCents?: number | null;
  currency?: string | null;
  status?: string | null;
  customerEmail?: string | null;
  raw?: unknown;
};

// ── Matching inbound mail to people ─────────────────────────────────────────

// email_lc is the address trimmed and lowercased by the database. These lookups
// used ilike, where _ and % are wildcards, so a_b@x.com also matched
// axb@x.com. One of them decides which deals a signed-in customer can see.

// Most recent deal for an email address. Used to attach a mailbox conversation to
// the right Scope Lock when the subject carries no reference number.
export async function findScopeLockByEmail(email: string): Promise<{ id: string; ref_no: string } | null> {
  const client = db();
  const address = (email || "").trim().toLowerCase();
  if (!client || !address) return null;
  try {
    const { data, error } = await client
      .from("scope_locks")
      .select("id, ref_no")
      .eq("email_lc", address)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return fail("findScopeLockByEmail", error);
    return (data as any) || null;
  } catch (e) {
    return fail("findScopeLockByEmail", e);
  }
}

/** The same client, for modules that do their own queries (portal sign-in). */
export const supabase = db;

/**
 * Every deal an address can see. The portal signs people in by email rather
 * than by reference, so one address with two builds has to get both.
 */
export async function listDealsForEmail(
  email: string,
): Promise<{ id: string; ref_no: string; company: string | null; stage: string | null; created_at: string }[]> {
  const client = db();
  const address = (email || "").trim().toLowerCase();
  if (!client || !address) return [];
  try {
    const { data, error } = await client
      .from("scope_locks")
      .select("id, ref_no, company, stage, created_at")
      .eq("email_lc", address)
      .order("created_at", { ascending: false });
    if (error) {
      fail("listDealsForEmail", error);
      return [];
    }
    return ((data as any) || []).filter((d: any) => d.ref_no);
  } catch (e) {
    fail("listDealsForEmail", e);
    return [];
  }
}

// Same idea for someone who only ever ran the calculator.
export async function findLeadByEmail(email: string): Promise<{ id: string } | null> {
  const client = db();
  const address = (email || "").trim().toLowerCase();
  if (!client || !address) return null;
  try {
    const { data, error } = await client
      .from("leads")
      .select("id")
      .ilike("email", address)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return fail("findLeadByEmail", error);
    return (data as any) || null;
  } catch (e) {
    return fail("findLeadByEmail", e);
  }
}

// Already stored? Lets the mailbox sync skip messages it has seen, so re-running it
// costs nothing and can't duplicate timeline entries.
export async function emailExists(provider: string, providerId: string): Promise<boolean> {
  const client = db();
  if (!client || !providerId) return false;
  try {
    const { data } = await client
      .from("emails")
      .select("id")
      .eq("provider", provider)
      .eq("provider_id", providerId)
      .limit(1)
      .maybeSingle();
    return !!(data as any)?.id;
  } catch {
    return false;
  }
}

// The most recent message we hold from the mailbox for a deal. Replying to its Graph
// id keeps the portal's reply in the same Outlook conversation.
export async function latestMailboxMessage(
  scopeLockId: string,
): Promise<{ provider_id: string | null; subject: string | null } | null> {
  const client = db();
  if (!client || !scopeLockId) return null;
  try {
    const { data, error } = await client
      .from("emails")
      .select("provider_id, subject")
      .eq("scope_lock_id", scopeLockId)
      .eq("provider", "graph")
      .eq("direction", "inbound")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return fail("latestMailboxMessage", error);
    return (data as any) || null;
  } catch (e) {
    return fail("latestMailboxMessage", e);
  }
}

// ── Customer portal ─────────────────────────────────────────────────────────

export type CustomerBundle = {
  deal: {
    id: string;
    ref_no: string;
    company: string | null;
    contact: string | null;
    tier: string | null;
    stage: string | null;
    monday_item_id: string | null;
    email: string | null;
    created_at: string;
    signed_at: string | null;
    signature_name: string | null;
    deposit_paid_at: string | null;
    delivered_at: string | null;
    warranty_ends_at: string | null;
    plan_tier: string | null;
    plan_price_usd: number | null;
    amount_usd: number | null;
    monthly_tools_usd: number | null;
  } | null;
  payments: { kind: string; amount_cents: number | null; currency: string | null; created_at: string }[];
  requests: { created_at: string; body: string }[];
};

// Everything the customer portal is allowed to show for one deal. Deliberately
// narrow: no admin notes, no internal timeline, no email log — only the customer's
// own milestones, their payments, and the requests they sent us.
export async function getCustomerBundle(refNo: string): Promise<CustomerBundle> {
  const empty: CustomerBundle = { deal: null, payments: [], requests: [] };
  const client = db();
  if (!client || !refNo) return empty;
  try {
    const { data: deal, error } = await client
      .from("scope_locks")
      .select(
        // stage and monday_item_id are here so the portal can still render when
        // Monday is unreachable: see the fallback in /api/portal.
        "id, ref_no, company, contact, tier, stage, monday_item_id, email, created_at, signed_at, signature_name, deposit_paid_at, delivered_at, warranty_ends_at, plan_tier, plan_price_usd, amount_usd, monthly_tools_usd",
      )
      .eq("ref_no", refNo)
      .maybeSingle();
    if (error || !deal) return empty;

    const dealId = (deal as any).id as string;
    const [payments, requests] = await Promise.all([
      client
        .from("payments")
        .select("kind, amount_cents, currency, created_at")
        .eq("scope_lock_id", dealId)
        .order("created_at", { ascending: false }),
      client
        .from("activity_log")
        .select("created_at, body")
        .eq("scope_lock_id", dealId)
        .eq("kind", "update_request")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    return {
      deal: deal as any,
      payments: (payments.data || []) as any,
      requests: (requests.data || []) as any,
    };
  } catch (e) {
    fail("getCustomerBundle", e);
    return empty;
  }
}

// ── Mailbox sync state (Microsoft Graph delta links) ────────────────────────

export async function getMailSyncState(folder: string): Promise<{ delta_link: string | null } | null> {
  const client = db();
  if (!client) return null;
  try {
    const { data, error } = await client.from("mail_sync_state").select("delta_link").eq("id", folder).maybeSingle();
    if (error) return fail("getMailSyncState", error);
    return (data as any) || null;
  } catch (e) {
    return fail("getMailSyncState", e);
  }
}

export async function setMailSyncState(folder: string, deltaLink: string | null): Promise<boolean> {
  const client = db();
  if (!client) return false;
  try {
    const { error } = await client.from("mail_sync_state").upsert(
      { id: folder, delta_link: deltaLink, last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
    if (error) return failed("setMailSyncState", error);
    return true;
  } catch (e) {
    return failed("setMailSyncState", e);
  }
}

// ── Backfill (admin, one-off) ───────────────────────────────────────────────

// Has this Monday item already been mirrored? Lets the backfill run repeatedly
// without creating duplicates.
async function alreadyMirrored(table: "leads" | "scope_locks", mondayItemId: string): Promise<boolean> {
  const client = db();
  if (!client || !mondayItemId) return false;
  try {
    const { data } = await client.from(table).select("id").eq("monday_item_id", mondayItemId).limit(1).maybeSingle();
    return !!data?.id;
  } catch {
    return false;
  }
}

export type BackfillResult = "inserted" | "skipped" | "failed";

export async function backfillLead(input: LeadInput): Promise<BackfillResult> {
  if (!input.mondayItemId) return "failed";
  if (await alreadyMirrored("leads", input.mondayItemId)) return "skipped";
  return (await recordLead(input)) ? "inserted" : "failed";
}

export async function backfillScopeLock(input: ScopeLockInput): Promise<BackfillResult> {
  if (!input.mondayItemId) return "failed";
  if (await alreadyMirrored("scope_locks", input.mondayItemId)) return "skipped";
  return (await recordScopeLock(input)) ? "inserted" : "failed";
}

export async function recordPayment(input: PaymentInput): Promise<string | null> {
  const client = db();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("payments")
      .upsert(
        {
          stripe_session_id: input.stripeSessionId,
          kind: input.kind,
          scope_lock_id: input.scopeLockId || null,
          monday_item_id: input.mondayItemId || null,
          amount_cents: input.amountCents ?? null,
          currency: (input.currency || "usd").toLowerCase(),
          status: input.status || "paid",
          customer_email: input.customerEmail || null,
          raw: input.raw ?? null,
        },
        { onConflict: "stripe_session_id" },
      )
      .select("id")
      .single();
    if (error) return fail("recordPayment", error);
    return data?.id ?? null;
  } catch (e) {
    return fail("recordPayment", e);
  }
}
