// What the build costs, in one place.
//
// The price used to be written out by hand in seven files: the offer page, the
// Build Plan form, the sign page, the proposal PDF, the FAQ, the schema.org
// block and the Stripe links. A price change across all of those is exactly the
// change that leaves one of them saying something different, so they all read
// from here now.
//
// Nothing in this file touches the network, the environment or the clock, so
// client and server compute the same number and the page can never advertise a
// price the checkout will not charge. The October 2026 discounts used to live
// here. They outlived their end date on the page, so each tier now has one
// price and no was-price.

export type TierKey = "promo" | "premium" | "advanced";

export type MilestoneKey = "deposit" | "mvp" | "balance";

type Milestone = { key: MilestoneKey; pct: number; label: string; note: string };

// Two shapes. The build tiers are paid against delivery milestones; Advanced is
// half up front, because the work starts with us inside someone else's systems
// and the scoping is the expensive part.
const BUILD_SCHEDULE: Milestone[] = [
  { key: "deposit", pct: 0.1, label: "10% now", note: "Deposit, secures your start date" },
  { key: "mvp", pct: 0.8, label: "80% on approval", note: "After the MVP plan is reviewed and approved" },
  { key: "balance", pct: 0.1, label: "10% on delivery", note: "Final balance at end of the 30-day build" },
];

const HALF_SCHEDULE: Milestone[] = [
  { key: "deposit", pct: 0.5, label: "50% now", note: "Deposit, books the scoping call and the work" },
  { key: "balance", pct: 0.5, label: "50% on delivery", note: "Final balance on handover" },
];

type TierConfig = {
  /** The label the rest of the app stores on the deal. */
  value: string;
  name: string;
  total: number;
  schedule: Milestone[];
  /** Advanced starts with a conversation: we cannot scope it without access. */
  requiresCall: boolean;
};

export const TIER_CONFIG: Record<TierKey, TierConfig> = {
  // The standard build. The key and the stored value keep their old names
  // because existing deals, sign links and Monday labels use them. Show `name`
  // to customers, never `value`.
  promo: {
    value: "PROMOTIONAL (Base + Free 2 Months)",
    name: "30-Day Build",
    total: 1500,
    schedule: BUILD_SCHEDULE,
    requiresCall: false,
  },
  // No longer offered. Kept so old links and rows still resolve.
  premium: {
    value: "Premium",
    name: "Premium",
    total: 2500,
    schedule: BUILD_SCHEDULE,
    requiresCall: false,
  },
  // Not a bigger build. A different job: keep the systems you have and work out
  // how they talk to each other, and where AI belongs in the workflow.
  advanced: {
    value: "Advanced (Integration + AI Layer)",
    name: "Advanced",
    total: 5000,
    schedule: HALF_SCHEDULE,
    requiresCall: true,
  },
};

export type Price = {
  tier: TierKey;
  name: string;
  /** What they pay in total. */
  total: number;
  requiresCall: boolean;
  /** The payment plan, already costed. */
  schedule: { key: MilestoneKey; label: string; note: string; amount: number }[];
  /** Convenience accessors. Zero for a milestone this tier does not have. */
  deposit: number;
  mvp: number;
  balance: number;
};

export function priceFor(tier: TierKey): Price {
  const cfg = TIER_CONFIG[tier];
  const total = cfg.total;

  // Rounded per milestone, then the largest one absorbs any rounding error, so
  // the plan always adds up to the total exactly.
  const schedule = cfg.schedule.map(m => ({
    key: m.key,
    label: m.label,
    note: m.note,
    amount: Math.round(total * m.pct),
  }));
  const drift = total - schedule.reduce((sum, m) => sum + m.amount, 0);
  if (drift !== 0) {
    const biggest = schedule.reduce((a, b) => (b.amount > a.amount ? b : a));
    biggest.amount += drift;
  }

  const amountOf = (k: MilestoneKey) => schedule.find(m => m.key === k)?.amount ?? 0;

  return {
    tier,
    name: cfg.name,
    total,
    requiresCall: cfg.requiresCall,
    schedule,
    deposit: amountOf("deposit"),
    mvp: amountOf("mvp"),
    balance: amountOf("balance"),
  };
}

export const usd = (n: number): string => "$" + n.toLocaleString("en-US");

/** Said wherever the Advanced option is offered. The timeline caveat is not
 *  small print: if a vendor will not let us integrate, the work changes shape. */
export const ADVANCED = {
  summary:
    "Keep the systems you already run. We work out how they connect to each other and where AI belongs in your workflow, then build that layer.",
  requires: [
    "A scoping call with us before anything starts.",
    "Access to the systems you want connected, or someone on your side who can grant it.",
  ],
  caveat:
    "If one of your vendors has no supported way for us to integrate, no API, no export, no webhook, we have to replicate that piece before we can connect it. That takes longer than 30 days and we will tell you at the scoping call if it applies. It does not cost more: replication is covered by the engagement fee you have already agreed.",
};
