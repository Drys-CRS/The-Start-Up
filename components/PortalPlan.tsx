"use client";
import { useState } from "react";
import { AlertCircle, ArrowRight, Check, Loader2 } from "lucide-react";

const TEAL = "#14b8a6";

export type PortalPlanData = {
  name: string;
  amountCents: number;
  periodEnd: string | null;
  ending: boolean;
  minTermEndsAt: string | null;
  canCancel: boolean;
  paymentProblem: boolean;
};

export type PortalPlanOffers = {
  minMonths: number;
  businessHours: string;
  plans: { key: string; name: string; monthlyUsd: number; points: string[] }[];
};

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) : "";

/**
 * The plan part of the customer portal: the plan they have, or the plans they
 * can choose from. Renders nothing when there is neither.
 */
export default function PortalPlan({ refNo, plan, offers, card, sectionTitle }: {
  refNo: string;
  plan: PortalPlanData | null;
  offers: PortalPlanOffers | null;
  card: React.CSSProperties;
  sectionTitle: React.CSSProperties;
}) {
  const [chosen, setChosen] = useState("");
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  // Both routes answer with a Stripe page to go to, or a reason not to.
  async function go(path: string, body: Record<string, unknown>, name: string) {
    setBusy(name);
    setError("");
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: refNo, ...body }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.url) {
        window.location.href = d.url;
        return;
      }
      setError(d.error || "Something went wrong. Please try again.");
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setBusy("");
  }

  const text: React.CSSProperties = { fontSize: 13, lineHeight: 1.6, color: "var(--c-mid)", margin: 0 };
  const errorLine = error ? (
    <p role="alert" style={{ color: "#dc2626", fontSize: 13, margin: "0.75rem 0 0" }}>{error}</p>
  ) : null;

  if (plan) {
    const link: React.CSSProperties = {
      background: "none", border: "1.5px solid var(--c-border, #e2e8f0)", borderRadius: 9, padding: "0.5rem 0.9rem",
      fontSize: 13, fontWeight: 600, color: "var(--c-dark)", cursor: busy ? "default" : "pointer", fontFamily: "inherit",
    };
    return (
      <div style={{ ...card, marginTop: "1rem" }}>
        <p style={sectionTitle}>Your plan</p>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: "var(--c-dark)" }}>{plan.name}</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: "var(--c-dark)" }}>
            ${(plan.amountCents / 100).toLocaleString("en-US")}/month
          </span>
        </div>
        {plan.paymentProblem && (
          <p style={{ ...text, display: "flex", gap: 8, color: "#dc2626", marginTop: 8 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            Your last payment didn&apos;t go through. Please update your card.
          </p>
        )}
        {plan.periodEnd && !plan.paymentProblem && (
          <p style={{ ...text, marginTop: 6 }}>
            {plan.ending ? `Ends on ${day(plan.periodEnd)}.` : `Next payment on ${day(plan.periodEnd)}.`}
          </p>
        )}
        {!plan.canCancel && !plan.ending && plan.minTermEndsAt && (
          <p style={{ ...text, marginTop: 4 }}>You can cancel here from {day(plan.minTermEndsAt)}.</p>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: "1rem" }}>
          <button type="button" style={link} disabled={!!busy} onClick={() => go("/api/plan/billing", { action: "card" }, "card")}>
            {busy === "card" ? "Opening…" : "Update card"}
          </button>
          {plan.canCancel && (
            <button type="button" style={link} disabled={!!busy} onClick={() => go("/api/plan/billing", { action: "cancel" }, "cancel")}>
              {busy === "cancel" ? "Opening…" : "Cancel plan"}
            </button>
          )}
        </div>
        {errorLine}
      </div>
    );
  }

  if (!offers) return null;

  const picked = offers.plans.find(p => p.key === chosen);
  const ready = !!picked && accept && !busy;

  return (
    <div style={{ ...card, marginTop: "1rem" }}>
      <p style={sectionTitle}>Keep it secure and running</p>
      <p style={text}>
        Choose a monthly plan and we host your system, keep it patched and backed up, and keep improving it.
      </p>

      <div role="radiogroup" aria-label="Plan" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, margin: "1rem 0" }}>
        {offers.plans.map(p => {
          const on = p.key === chosen;
          return (
            <button
              key={p.key} type="button" role="radio" aria-checked={on} onClick={() => setChosen(p.key)}
              style={{
                textAlign: "left", borderRadius: 12, padding: "1rem", cursor: "pointer", fontFamily: "inherit",
                border: `2px solid ${on ? TEAL : "var(--c-border, #e2e8f0)"}`, background: "var(--c-page)",
              }}
            >
              <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "var(--c-dark)" }}>{p.name}</span>
              <span style={{ display: "block", fontSize: 20, fontWeight: 800, color: "var(--c-dark)", margin: "4px 0 8px" }}>
                ${p.monthlyUsd.toLocaleString("en-US")}<span style={{ fontSize: 12, fontWeight: 500, color: "var(--c-light)" }}>/month</span>
              </span>
              {p.points.map(point => (
                <span key={point} style={{ display: "flex", gap: 6, fontSize: 12, lineHeight: 1.5, color: "var(--c-mid)", marginBottom: 4 }}>
                  <Check size={14} color={TEAL} style={{ flexShrink: 0, marginTop: 2 }} /> {point}
                </span>
              ))}
            </button>
          );
        })}
      </div>

      <p style={{ ...text, fontSize: 12 }}>
        Reply times count business hours only: {offers.businessHours}. Other companies&apos; tools, such as
        paid APIs, aren&apos;t included. You pay for those at cost.
      </p>

      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "1rem 0", cursor: "pointer" }}>
        <input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)}
          style={{ marginTop: 3, width: 15, height: 15, flexShrink: 0, accentColor: TEAL }} />
        <span style={text}>
          I agree to the <a href="/terms" target="_blank" style={{ color: TEAL }}>Terms</a>.{" "}
          {picked ? `My card will be charged $${picked.monthlyUsd.toLocaleString("en-US")} today and every month until I cancel.` : "My card will be charged today and every month until I cancel."}{" "}
          The plan has a {offers.minMonths}-month minimum, then continues month to month.
        </span>
      </label>

      <button type="button" disabled={!ready}
        onClick={() => go("/api/plan/checkout", { tier: chosen, accept }, "checkout")}
        style={{
          display: "inline-flex", alignItems: "center", gap: 8, border: "none", borderRadius: 10, padding: "0.7rem 1.3rem",
          background: TEAL, color: "#fff", fontWeight: 700, fontSize: 14, fontFamily: "inherit",
          cursor: ready ? "pointer" : "default", opacity: ready ? 1 : 0.5,
        }}>
        {busy ? <Loader2 size={16} className="spin" /> : null}
        Continue to payment <ArrowRight size={16} />
      </button>
      {errorLine}
    </div>
  );
}
