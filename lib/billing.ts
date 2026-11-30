import type Stripe from "stripe";
import { dbConfigured, supabase } from "./db";

// Money-critical database work: webhook idempotency and the price a customer
// actually agreed to.
//
// lib/db.ts swallows its errors, because a customer's submission must never
// fail over a logging problem. That is the wrong rule here. The webhook has to
// know a write failed so it can ask Stripe to send the event again, and
// checkout has to refuse rather than guess a price. So these helpers report
// failure, and the caller decides.
//
// Without Supabase configured (a fresh clone) nothing can have been stored, so
// they act as if there is no history instead of blocking.

/**
 * Note that Stripe sent this event, and whether we have already finished it.
 *
 * Recording it and finishing it are separate on purpose. If seeing an event
 * counted as handling it, then a failed first attempt would make us ignore
 * Stripe's retry, and the payment would never be recorded.
 */
export async function receiveEvent(event: Stripe.Event): Promise<{ ok: boolean; processed: boolean }> {
  if (!dbConfigured()) return { ok: true, processed: false };
  const client = supabase();
  if (!client) return { ok: false, processed: false };
  try {
    const insert = await client
      .from("stripe_events")
      .upsert(
        { id: event.id, type: event.type, livemode: !!event.livemode },
        { onConflict: "id", ignoreDuplicates: true },
      );
    if (insert.error) throw insert.error;

    const { data, error } = await client
      .from("stripe_events")
      .select("processed_at")
      .eq("id", event.id)
      .maybeSingle();
    if (error) throw error;
    return { ok: !!data, processed: !!data?.processed_at };
  } catch (e) {
    console.error("billing: receiveEvent failed", event.id, e);
    return { ok: false, processed: false };
  }
}

/**
 * Finish an event. True for exactly one delivery, which is the one that may
 * send emails and write to the timeline. Call it only after the work that must
 * not be lost has succeeded.
 */
export async function claimEvent(eventId: string): Promise<{ ok: boolean; claimed: boolean }> {
  if (!dbConfigured()) return { ok: true, claimed: true };
  const client = supabase();
  if (!client) return { ok: false, claimed: false };
  try {
    const { data, error } = await client
      .from("stripe_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("id", eventId)
      .is("processed_at", null)
      .select("id");
    if (error) throw error;
    return { ok: true, claimed: (data || []).length === 1 };
  } catch (e) {
    console.error("billing: claimEvent failed", eventId, e);
    return { ok: false, claimed: false };
  }
}

/**
 * What the customer signed for. terms is null when we have no record of the
 * deal. Its totalUsd is null until they sign, and on deals signed before 30
 * November 2026, when we started saving it. Its planTier is null on deals
 * signed before builds came with a plan.
 *
 * ok is false when we could not find out, and then nobody should be charged.
 */
export type AgreedTerms = {
  id: string;
  refNo: string;
  totalUsd: number | null;
  planTier: string | null;
  planPriceUsd: number | null;
  termsVersion: string | null;
};

const positive = (v: unknown): number | null => (v != null && Number(v) > 0 ? Number(v) : null);

export async function getAgreedTerms(mondayItemId: string): Promise<{ ok: boolean; terms: AgreedTerms | null }> {
  if (!dbConfigured()) return { ok: true, terms: null };
  const client = supabase();
  if (!client) return { ok: false, terms: null };
  try {
    const { data, error } = await client
      .from("scope_locks")
      .select("id, ref_no, amount_usd, plan_tier, plan_price_usd, terms_version")
      .eq("monday_item_id", mondayItemId)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { ok: true, terms: null };
    return {
      ok: true,
      terms: {
        id: data.id,
        refNo: data.ref_no,
        totalUsd: positive(data.amount_usd),
        planTier: data.plan_tier || null,
        planPriceUsd: positive(data.plan_price_usd),
        termsVersion: data.terms_version || null,
      },
    };
  } catch (e) {
    console.error("billing: getAgreedTerms failed", mondayItemId, e);
    return { ok: false, terms: null };
  }
}

/** Has this part of the deal already been paid for, in a different checkout?
 *  Throws when it cannot tell. */
export async function paidElsewhere(scopeLockId: string, kind: string, sessionId: string): Promise<boolean> {
  const client = supabase();
  if (!client) throw new Error("Supabase is not configured");
  const { data, error } = await client
    .from("payments")
    .select("stripe_session_id")
    .eq("scope_lock_id", scopeLockId)
    .eq("kind", kind);
  if (error) throw error;
  return (data || []).some((p: any) => p.stripe_session_id && p.stripe_session_id !== sessionId);
}
