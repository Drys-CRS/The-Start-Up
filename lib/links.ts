import { TIER_CONFIG, type DealKind, type TierKey } from "./pricing";
import { SITE_URL } from "./site";

// Absolute, customer-facing URLs used in emails and redirects. Built in one place
// so the query parameters each page expects never drift between senders.

// Map a Scope Lock's stored tier label to its pricing family. Advanced is
// checked first: its label is the only one a human might also write "premium"
// into, and the integration engagement is not a build tier.
export function tierKey(label: string): TierKey | null {
  if (/review/i.test(label)) return "review";
  if (/advanced/i.test(label)) return "advanced";
  if (/promo/i.test(label)) return "promo";
  if (/premium/i.test(label)) return "premium";
  return null;
}

/** A build or a review, from the tier stored on the deal. */
export function dealKind(label: string | null | undefined): DealKind {
  const key = tierKey(label || "");
  return key ? TIER_CONFIG[key].kind : "build";
}

/** What to call a deal's tier in front of a customer. The stored label can be
 *  an old one, such as the promotional package. */
export function tierName(label: string | null | undefined): string {
  const key = tierKey(label || "");
  return key ? TIER_CONFIG[key].name : label || "";
}

export function signUrl(o: {
  ref: string;
  itemId: string;
  email: string;
  tierLabel: string;
  /** The plan they picked, so the sign page starts on it. They can change it there. */
  plan?: string | null;
}): string {
  const q = new URLSearchParams({
    ref: o.ref,
    item: o.itemId,
    t: tierKey(o.tierLabel) ?? "promo",
    c: "USD",
    e: o.email,
  });
  if (o.plan) q.set("p", o.plan);
  return `${SITE_URL}/sign?${q}`;
}

// Goes through /api/pay, which re-verifies the deal and redirects to Stripe.
export function payUrl(o: { itemId: string; email: string }): string {
  return `${SITE_URL}/api/pay?${new URLSearchParams({ item: o.itemId, e: o.email })}`;
}

export function statusUrl(ref?: string): string {
  return `${SITE_URL}/status${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`;
}

export function buildPlanUrl(): string {
  return `${SITE_URL}/calculator?step=buildplan`;
}

export type FollowUpBoard = "leads" | "scope";

export function unsubscribeUrl(o: { board: FollowUpBoard; itemId: string; email: string }): string {
  return `${SITE_URL}/unsubscribe?${new URLSearchParams({ b: o.board, item: o.itemId, e: o.email })}`;
}

export function mondayBoardUrl(boardId: string): string {
  return `https://view.monday.com/boards/${boardId}`;
}

/** Deep link to one item on a board. Monday calls items "pulses" in URLs. */
export function mondayItemUrl(boardId: string, itemId: string): string {
  return `https://view.monday.com/boards/${boardId}/pulses/${itemId}`;
}
