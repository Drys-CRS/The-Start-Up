// Single source of truth for what each Scope Lock stage means, in plain language.
// Keyed by the exact Monday.com status labels used across the app
// (set in app/api/scope-lock, app/api/sign, and app/api/stripe-webhook).
// Consumed by both the customer status page (app/status) and the status emails
// (lib/email.ts) so the copy never drifts.
//
// The groups below are the only lists of stages. Checkout, the portal and the
// admin pages each used to keep their own, and they disagreed: the admin picker
// had no "Build Active", which is the stage the second payment sets. No server
// imports here, because the admin stage picker runs in the browser.

import { WARRANTY_DAYS, type DealKind, type MilestoneKey } from "./pricing";

const clean = (label: string | null | undefined) => (label || "").trim();

/** Every stage a build can be in, in order. What the admin picker offers. */
export const BUILD_STAGES = [
  "New",
  "Reviewing",
  "Scoped & Sent",
  "Approved",
  "Signed",
  "Deposit Paid",
  "Planning",
  "Awaiting MVP Approval",
  "Build Active",
  "In Build",
  "Ready for Handover",
  "Delivered",
] as const;

/**
 * Every stage a review can be in. None shares a name with a build stage:
 * reminders, the portal and the admin pages decide what to do from the stage
 * alone, so a review at "New" would be asked to sign a build agreement.
 */
export const REVIEW_STAGES = [
  "Review Requested",
  "Review Paid",
  "Review In Progress",
  "Review Delivered",
] as const;

export const stagesFor = (kind: DealKind): readonly string[] => (kind === "review" ? REVIEW_STAGES : BUILD_STAGES);

export const isReviewStage = (label: string | null | undefined) =>
  (REVIEW_STAGES as readonly string[]).includes(clean(label));

/** A review that has been paid for. */
export const isReviewPaid = (label: string | null | undefined) =>
  isReviewStage(label) && clean(label) !== "Review Requested";

/** The work is finished and handed over, for either kind of deal. */
export const isDelivered = (label: string | null | undefined) =>
  clean(label) === "Delivered" || clean(label) === "Review Delivered";

/** The payment a deal is waiting for at this stage, if any. */
export function paymentDue(label: string | null | undefined): MilestoneKey | null {
  if (clean(label) === "Signed") return "deposit";
  if (clean(label) === "Awaiting MVP Approval") return "mvp";
  if (clean(label) === "Ready for Handover") return "balance";
  if (clean(label) === "Review Requested") return "full";
  return null;
}

const SIGNABLE = new Set(["New", "Reviewing", "Scoped & Sent", "Approved"]);
const DEPOSIT_PAID = new Set([
  "Deposit Paid", "Planning", "Awaiting MVP Approval", "Build Active", "In Build", "Ready for Handover", "Delivered",
]);

/** The customer still has an agreement to sign. */
export const isSignable = (label: string | null | undefined) => SIGNABLE.has(clean(label));

/** The deposit is in. A deposit link is never offered from here on. */
export const isDepositPaid = (label: string | null | undefined) => DEPOSIT_PAID.has(clean(label));

/** Scoping is done and the work is real. */
export const isCommitted = (label: string | null | undefined) =>
  clean(label) === "Signed" || isDepositPaid(label);

/** The stage each payment moves a deal to. */
export const STAGE_AFTER_PAYMENT: Partial<Record<MilestoneKey, string>> = {
  deposit: "Deposit Paid", // planning starts
  mvp: "Build Active",     // MVP approved, full build underway
  balance: "Delivered",    // project complete
  full: "Review Paid",     // the whole price of a review
};

export type StageMeta = {
  title: string;        // short customer-facing stage name
  description: string;  // what this stage means
  next: string;         // what happens next
  step: number;         // 1-based position for a progress indicator
};

export const STAGE_ORDER = [
  "New",
  "Signed",
  "Deposit Paid",
  "Build Active",
  "Delivered",
] as const;

export const STAGE_META: Record<string, StageMeta> = {
  New: {
    title: "Build Plan received",
    description:
      "We have your Build Plan and it's in our pipeline. Our team is reviewing the scope, pricing, and a start date.",
    next: "Review and sign your agreement using the link in your confirmation email, then pay the deposit to lock in your start date.",
    step: 1,
  },
  Signed: {
    title: "Agreement signed",
    description:
      "Your Scope Lock agreement is signed and on file. You're one step away from kicking off the build.",
    next: "Pay your deposit to lock in your start date and begin the planning phase.",
    step: 2,
  },
  "Deposit Paid": {
    title: "Deposit paid — planning underway",
    description:
      "Your deposit is confirmed and planning has started. We'll be in touch within one business day to schedule your kick-off call.",
    next: "We finalise the plan and begin your build. Your 30-day build clock starts on the agreed start date.",
    step: 3,
  },
  "Build Active": {
    title: "Build in progress",
    description:
      "Your MVP is approved and the full build is underway. This is the main development phase of your project.",
    next: "We deliver your finished build for review, followed by the final balance.",
    step: 4,
  },
  Delivered: {
    title: "Delivered",
    description:
      "Your build is complete and delivered. Thank you for building with The Startup.",
    next: `Faults in what we delivered are fixed free for ${WARRANTY_DAYS} days. Use your portal to see your plan and ask for support.`,
    step: 5,
  },
};

Object.assign(STAGE_META, {
  "Awaiting MVP Approval": {
    title: "Your MVP plan is ready",
    description: "We have sent you the plan for your build. We continue once you approve it.",
    next: "Read the plan. If you're happy with it, approve it by making the next payment in your portal. If not, reply and tell us what to change.",
    step: 3,
  },
  "Ready for Handover": {
    title: "Ready for handover",
    description: "Your build is finished and ready to hand over.",
    next: "Pay the final balance in your portal. If your agreement includes a monthly plan, it starts at the same time, and its first month is charged with the balance.",
    step: 4,
  },
  "Review Requested": {
    title: "Review requested",
    description: "We have your request. Your review is booked once payment goes through.",
    next: "Pay for your review. We then email you within one business day to arrange access.",
    step: 1,
  },
  "Review Paid": {
    title: "Review booked",
    description: "Your payment is confirmed and your review is booked.",
    next: "We will email you within one business day to arrange access to your tool. Please don't email passwords or keys. Your review week starts once we have the access we need.",
    step: 2,
  },
  "Review In Progress": {
    title: "Review in progress",
    description: "We have the access we need. We are reviewing your tool and fixing the critical problems we find.",
    next: "You will get your report within one week of the day we got access.",
    step: 3,
  },
  "Review Delivered": {
    title: "Review delivered",
    description: "Your review is finished and we have sent you the report. It covers what we fixed and what is left.",
    next: "Read the report and reply to us with any questions.",
    step: 4,
  },
});

// Set by hand on the board. To the customer they are the same step.
STAGE_META.Planning = STAGE_META["Deposit Paid"];
STAGE_META["In Build"] = STAGE_META["Build Active"];

// Safe lookup that always returns something renderable, even for an unknown label.
export function stageMeta(label: string | null | undefined): StageMeta {
  const key = (label || "").trim();
  return (
    STAGE_META[key] || {
      title: key || "In progress",
      description: "Your order is being processed by our team.",
      next: "We'll be in touch with the next step shortly.",
      step: 0,
    }
  );
}
