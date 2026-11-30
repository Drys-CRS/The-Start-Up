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
 * The total the customer signed for, or null when none was saved: they have not
 * signed yet, or they signed before 30 November 2026, when we started saving it.
 * ok is false when we could not find out, and then nobody should be charged.
 */
export async function getAgreedTotal(mondayItemId: string): Promise<{ ok: boolean; totalUsd: number | null }> {
  if (!dbConfigured()) return { ok: true, totalUsd: null };
  const client = supabase();
  if (!client) return { ok: false, totalUsd: null };
  try {
    const { data, error } = await client
      .from("scope_locks")
      .select("amount_usd")
      .eq("monday_item_id", mondayItemId)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    const total = data?.amount_usd == null ? null : Number(data.amount_usd);
    return { ok: true, totalUsd: total && total > 0 ? total : null };
  } catch (e) {
    console.error("billing: getAgreedTotal failed", mondayItemId, e);
    return { ok: false, totalUsd: null };
  }
}
