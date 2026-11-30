"use client";
import { track } from "@vercel/analytics";
import { useEffect, useRef, useState } from "react";
import { CheckCircle, AlertCircle, Loader2, CreditCard, ShieldCheck } from "lucide-react";
import { BUSINESS_HOURS, PLANS, PLAN_MIN_MONTHS, WARRANTY_DAYS, priceFor, usd, type PlanKey, type TierKey } from "@/lib/pricing";

type Stage = "form" | "signing" | "signed" | "paying" | "error";

// TEAL is brand-constant; all other colours come from CSS custom properties
// so they switch automatically with the dark/light class on <html>.
const TEAL = "#14b8a6";

const TIER_LABEL: Record<string, string> = {
  promo:    "30-Day Build",
  premium:  "Premium",
  advanced: "Advanced, integration and AI layer",
};

// The payment schedule depends on the tier: builds are 10/80/10, Advanced is
// 50/50. Figures come from lib/pricing, which is also what the Stripe link charges and
// what the signed PDF says, so the three cannot drift apart.
const TIER_KEYS = ["promo", "premium", "advanced"] as const;
const amountsFor = (tier: string) => {
  const p = priceFor((TIER_KEYS as readonly string[]).includes(tier) ? (tier as TierKey) : "promo");
  return {
    total: usd(p.total),
    deposit: usd(p.deposit),
    schedule: p.schedule,
    requiresCall: p.requiresCall,
  };
};


const KEY_TERMS = [
  "The total and payment schedule shown above",
  "The monthly plan you choose above, starting at delivery",
  `The delivery terms in your proposal, and a ${WARRANTY_DAYS}-day warranty on what we deliver`,
  "All Terms & Conditions including scope, confidentiality, and liability",
  "Ownership of all deliverables transfers to you upon final payment",
];

export default function SignPage() {
  const [ref,         setRef]         = useState("");
  const [item,        setItem]        = useState("");
  const [tier,        setTier]        = useState("promo");
  const cur = "USD";
  const [email,       setEmail]       = useState("");
  const [plan,        setPlan]        = useState<PlanKey | "">("");

  const [name,   setName]   = useState("");
  const [agreed, setAgreed] = useState(false);

  const [stage,  setStage]  = useState<Stage>("form");
  const [errMsg, setErrMsg] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setRef(p.get("ref")   || "");
    setItem(p.get("item") || "");
    setTier(p.get("t")    || "promo");
    setEmail(p.get("e")   || "");
    const wanted = p.get("p") || "";
    if (Object.keys(PLANS).includes(wanted)) setPlan(wanted as PlanKey);
  }, []);

  // The signature is drawn onto white paper rather than onto the page.
  //
  // It used to draw near-black ink straight onto a transparent canvas sitting
  // on var(--c-subtle). In dark mode that is black on near-black, so the box
  // looked empty and people thought the signature had not been captured. It
  // had: the PNG posted to /api/sign was correct the whole time, which is the
  // worse version of the bug, because the fix is invisible in the record.
  //
  // Filling the paper also makes what is on screen exactly what gets stored
  // and embedded in the PDF, so it cannot go wrong again on a theme change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Back the canvas at device resolution: this image ends up in a PDF, where
    // a 500px-wide signature stretched across the page looks like a fax.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 500;
    const H = 110;
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // The signing line, so an empty box reads as somewhere to sign.
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, H - 28);
    ctx.lineTo(W - 40, H - 28);
    ctx.stroke();

    const signed = name.trim();
    if (!signed) return;

    // Shrink to fit rather than overflow the paper on a long legal name.
    let size = 30;
    ctx.font = `italic ${size}px Georgia, 'Times New Roman', serif`;
    while (ctx.measureText(signed).width > W - 100 && size > 14) {
      size -= 1;
      ctx.font = `italic ${size}px Georgia, 'Times New Roman', serif`;
    }

    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(signed, W / 2, H - 36);
  }, [name]);

  async function submitSignature() {
    if (!name.trim() || !agreed || !plan) return;
    setStage("signing");
    try {
      const sigDataUrl = canvasRef.current!.toDataURL("image/png");
      const res = await fetch("/api/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref, item, name, sigDataUrl, email, plan }),
      });
      if (res.ok) { track("Agreement Signed"); setStage("signed"); }
      else {
        const d = await res.json().catch(() => ({}));
        setErrMsg(d.error || "Submission failed. Please try again.");
        setStage("error");
      }
    } catch {
      setErrMsg("Network error. Check your connection and try again.");
      setStage("error");
    }
  }

  async function startPayment() {
    setStage("paying");
    track("Checkout Started", { type: "deposit" });
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, item, tier, cur, email, paymentType: "deposit" }),
    });
    if (res.ok) {
      const { url } = await res.json();
      window.location.href = url;
    } else {
      const d = await res.json().catch(() => ({}));
      setErrMsg(d.error || "Could not start payment. Please contact us directly.");
      setStage("error");
    }
  }

  const amountInfo = amountsFor(tier);
  const ai = amountInfo; // shorthand
  const canSign    = name.trim().length > 0 && agreed && !!plan;

  // ── Signed success + payment ───────────────────────────────────────────────
  if (stage === "signed" || stage === "paying") {
    return (
      <main style={S.page} className="sign-page">
        <div style={{ ...S.card, maxWidth: 540 }} className="sign-card">
          <div style={{ textAlign: "center", marginBottom: "1.75rem" }}>
            <CheckCircle size={52} color={TEAL} style={{ margin: "0 auto 0.75rem" }} />
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--c-dark)", margin: "0 0 0.4rem" }}>
              Agreement Signed
            </h1>
            <p style={{ color: "var(--c-mid)", fontSize: 14, margin: 0 }}>
              Your signature has been recorded and attached to your Build Plan record.
            </p>
          </div>

          <div style={{ background: "var(--c-subtle)", borderRadius: 10, padding: "1rem 1.25rem", marginBottom: "1.5rem" }}>
            <Row label="Reference" value={ref || "—"} />
            <Row label="Signed by" value={name} />
            <Row label="Date"      value={new Date().toLocaleDateString("en-US", { day: "2-digit", month: "long", year: "numeric" })} />
            <Row label="Package"   value={TIER_LABEL[tier] ?? tier} last={!plan} />
            {plan && <Row label="Plan, from delivery" value={`${PLANS[plan].name}, ${usd(PLANS[plan].monthlyUsd)} a month`} last />}
          </div>

          <div style={{ borderTop: `1.5px solid var(--c-border)`, paddingTop: "1.5rem" }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: "var(--c-dark)", margin: "0 0 0.5rem" }}>
              Pay Your Deposit to Start
            </h2>
            <p style={{ color: "var(--c-mid)", fontSize: 13, margin: "0 0 1rem", lineHeight: 1.5 }}>
              This secures your start date and kicks off planning. What remains is due at the milestones below.
            </p>

            {/* Payment milestone breakdown */}
            <div style={{ background: "var(--c-subtle)", borderRadius: 10, padding: "0.85rem 1rem", marginBottom: "1rem" }}>
              {ai.schedule.map((row, i) => (
                <div key={row.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "0.5rem 0", borderBottom: i < ai.schedule.length - 1 ? `1px solid var(--c-border)` : "none" }}>
                  <div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: i === 0 ? TEAL : "var(--c-mid)" }}>{row.label}</span>
                    <div style={{ fontSize: 11, color: "var(--c-light)", marginTop: 1 }}>{row.note}</div>
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 700, color: i === 0 ? TEAL : "var(--c-mid)" }}>{usd(row.amount)}</span>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "0.5rem" }}>
                <span style={{ fontSize: 11, color: "var(--c-light)", fontWeight: 600 }}>TOTAL INVESTMENT</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--c-dark)" }}>{ai.total}</span>
              </div>
            </div>

            <button
              onClick={startPayment}
              disabled={stage === "paying"}
              style={{ ...S.btn, background: TEAL, color: "#fff", cursor: "pointer" }}
            >
              {stage === "paying"
                ? <><Loader2 size={17} style={{ animation: "spin 1s linear infinite" }} /> Redirecting…</>
                : <><CreditCard size={17} /> Pay {ai.deposit} deposit</>}
            </button>

            <p style={{ color: "var(--c-light)", fontSize: 11, textAlign: "center", marginTop: "0.6rem" }}>
              Secured by Stripe, SSL encrypted
            </p>
          </div>
        </div>
        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
          @media (max-width: 600px) {
            .sign-card { padding: 1.25rem !important; }
            .sign-page { padding: 1rem 0.75rem !important; align-items: flex-start !important; }
          }
        `}</style>
      </main>
    );
  }

  // ── Error screen ───────────────────────────────────────────────────────────
  if (stage === "error") {
    return (
      <main style={S.page}>
        <div style={{ ...S.card, maxWidth: 440, textAlign: "center" }}>
          <AlertCircle size={48} color="#dc2626" style={{ margin: "0 auto 1rem" }} />
          <h1 style={{ fontSize: 20, fontWeight: 700, color: "var(--c-dark)", marginBottom: "0.5rem" }}>Something went wrong</h1>
          <p style={{ color: "var(--c-mid)", fontSize: 14, marginBottom: "1.5rem" }}>{errMsg}</p>
          <button onClick={() => setStage("form")} style={{ ...S.btn, background: TEAL, color: "#fff", cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  // ── Main form ──────────────────────────────────────────────────────────────
  return (
    <main style={S.page} className="sign-page">
      <div style={{ ...S.card, maxWidth: 580 }} className="sign-card">

        {/* Header */}
        <div style={{ background: "#0f172a", margin: "-2rem -2rem 1.75rem", borderRadius: "16px 16px 0 0", padding: "1.5rem 2rem" }} className="sign-header">
          <div style={{ fontSize: 11, fontWeight: 700, color: TEAL, letterSpacing: 2, marginBottom: 6 }}>THE STARTUP</div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: "#fff", margin: "0 0 4px" }}>Build Plan Agreement</h1>
          {ref && <div style={{ fontSize: 12, color: "#94a3b8" }}>Reference: {ref}</div>}
        </div>

        {/* Package summary */}
        <div style={{ background: "var(--c-teal-soft)", border: `1.5px solid ${TEAL}40`, borderRadius: 10,
          padding: "0.85rem 1.25rem", marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: TEAL, marginBottom: 2 }}>SELECTED PACKAGE</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "var(--c-dark)" }}>{TIER_LABEL[tier] ?? tier}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>{ai.total}</div>
              <div style={{ fontSize: 11, color: "var(--c-mid)" }}>total investment</div>
            </div>
          </div>
          <div style={{ borderTop: `1px solid ${TEAL}30`, paddingTop: 8, display: "flex", gap: 8, justifyContent: "space-between" }}>
            {ai.schedule.map((s, i) => (
              <div key={s.key} style={{ textAlign: "center", flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: i === 0 ? TEAL : "var(--c-mid)" }}>{usd(s.amount)}</div>
                <div style={{ fontSize: 10, color: "var(--c-light)", marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Every build comes with a plan. It starts at delivery. */}
        <div role="radiogroup" aria-label="Monthly plan" style={{ marginBottom: "1.5rem" }}>
          <p style={{ fontSize: 13, color: "var(--c-mid)", margin: "0 0 0.5rem", fontWeight: 600 }}>
            Your monthly plan, from delivery
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
            {(Object.keys(PLANS) as PlanKey[]).map(key => {
              const p = PLANS[key];
              const on = plan === key;
              return (
                <button key={key} type="button" role="radio" aria-checked={on} onClick={() => setPlan(key)}
                  style={{ textAlign: "left", borderRadius: 10, padding: "0.8rem 1rem", cursor: "pointer", fontFamily: "inherit",
                    border: `2px solid ${on ? TEAL : "var(--c-border)"}`, background: "var(--c-subtle)" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, fontWeight: 700, color: "var(--c-dark)" }}>
                    <span>{p.name}</span><span>{usd(p.monthlyUsd)}/mo</span>
                  </span>
                  <span style={{ display: "block", fontSize: 11, lineHeight: 1.5, color: "var(--c-mid)", marginTop: 4 }}>
                    {p.improvementsPerMonth} improvements a month. {p.responseLabel}.{p.quarterlyRoadmap ? " A roadmap every quarter." : ""}
                  </span>
                </button>
              );
            })}
          </div>
          <p style={{ fontSize: 11, color: "var(--c-light)", margin: "0.5rem 0 0", lineHeight: 1.5 }}>
            Covers hosting, security updates and backups. Nothing monthly is charged until delivery. Then there&apos;s a{" "}
            {PLAN_MIN_MONTHS}-month minimum, and after that it continues month to month until you cancel. Business
            hours: {BUSINESS_HOURS.label}. See the <a href="/terms" target="_blank" style={{ color: TEAL }}>Terms</a>.
          </p>
        </div>

        {/* Key terms */}
        <p style={{ fontSize: 13, color: "var(--c-mid)", margin: "0 0 0.75rem", fontWeight: 600 }}>By signing, you agree to:</p>
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 1.5rem" }}>
          {KEY_TERMS.map((t, i) => (
            <li key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 8 }}>
              <ShieldCheck size={15} color={TEAL} style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 13, color: "var(--c-mid)", lineHeight: 1.5 }}>{t}</span>
            </li>
          ))}
        </ul>

        {/* Name */}
        <label style={S.label}>Full Legal Name</label>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Jane Smith"
          style={S.input}
        />

        {/* Signature preview */}
        <label style={{ ...S.label, margin: "1.25rem 0 0.4rem" }}>Your Signature</label>
        <div style={{ border: `2px solid ${name.trim() ? TEAL : "var(--c-border)"}`, borderRadius: 10, background: "var(--c-subtle)", transition: "border-color 0.15s", overflow: "hidden" }}>
          <canvas ref={canvasRef} style={{ width: "100%", height: 110, display: "block", borderRadius: 8 }} />
        </div>
        <p style={{ fontSize: 11, color: "var(--c-light)", margin: "4px 0 0", textAlign: "center" }}>
          {name.trim() ? "Signature captured. Your typed name is your legal digital signature." : "Your signature will appear here as you type your name above."}
        </p>

        {/* Agree */}
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", margin: "1.25rem 0" }}>
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}
            style={{ marginTop: 3, accentColor: TEAL, width: 15, height: 15, flexShrink: 0 }} />
          <span style={{ fontSize: 13, color: "var(--c-mid)", lineHeight: 1.5 }}>
            I have read and understood the Terms &amp; Conditions in this proposal, including that other companies&apos; tools (such as my CRM and paid APIs) are my responsibility and aren&apos;t included. I agree to the monthly plan I chose above. Its first payment is charged at delivery together with my final balance, and it then renews every month until I cancel, with a {PLAN_MIN_MONTHS}-month minimum. I agree that this digital signature constitutes a legally binding acceptance of all terms.
          </span>
        </label>

        {/* Submit */}
        <button
          onClick={submitSignature}
          disabled={!canSign || stage === "signing"}
          style={{ ...S.btn, background: canSign ? TEAL : "var(--c-border)", color: canSign ? "#fff" : "var(--c-light)", cursor: canSign ? "pointer" : "not-allowed" }}
        >
          {stage === "signing"
            ? <><Loader2 size={17} style={{ animation: "spin 1s linear infinite" }} /> Submitting…</>
            : "Sign Agreement"}
        </button>
      </div>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 600px) {
          .sign-card { padding: 1.25rem !important; }
          .sign-page { padding: 1rem 0.75rem !important; align-items: flex-start !important; }
          .sign-header { margin: -1.25rem -1.25rem 1.5rem !important; }
        }
      `}</style>
    </main>
  );
}

function Row({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
      padding: "0.45rem 0", borderBottom: last ? "none" : `1px solid var(--c-border)` }}>
      <span style={{ fontSize: 12, color: "var(--c-light)" }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--c-dark)" }}>{value}</span>
    </div>
  );
}

const S: Record<string, React.CSSProperties> = {
  page:  { minHeight: "100vh", background: "var(--c-page)", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem 1rem" },
  card:  { background: "var(--c-card)", borderRadius: 16, padding: "2rem", width: "100%", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" },
  label: { display: "block", fontSize: 12, fontWeight: 700, color: "var(--c-mid)", letterSpacing: 0.5, marginBottom: 6 },
  input: { width: "100%", padding: "0.7rem 0.9rem", border: "1.5px solid var(--c-border)", borderRadius: 8, fontSize: 14, color: "var(--c-dark)", background: "var(--c-input-bg)", outline: "none", boxSizing: "border-box" },
  btn:   { width: "100%", padding: "0.9rem", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "background 0.15s" },
};
