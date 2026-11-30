"use client";
import { useState } from "react";
import { CheckCircle, Loader2, Send } from "lucide-react";

const TEAL = "#14b8a6";

export type PortalSupportData = {
  /** "plan" for a client on a plan, "warranty" for a fault in a recent build. */
  mode: "plan" | "warranty";
  warrantyEndsAt: string | null;
  types: { value: string; label: string }[];
  responseLabel: string;
  businessHours: string;
  improvements: { used: number; included: number } | null;
  requests: {
    number: string; subject: string; type: string; status: string; createdAt: string;
    /** Already worded, in our time zone. Null once we have replied. */
    replyBy: string | null;
    respondedAt: string | null;
  }[];
  checks: { period: string; completedAt: string; items: { label: string; done: boolean }[] }[];
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
const month = (period: string) =>
  new Date(`${period}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** Support in the customer portal, for a client on a plan or under warranty. */
export default function PortalSupport({ refNo, data, card, sectionTitle, input, label, onSent }: {
  refNo: string;
  data: PortalSupportData;
  card: React.CSSProperties;
  sectionTitle: React.CSSProperties;
  input: React.CSSProperties;
  label: React.CSSProperties;
  onSent: () => void;
}) {
  const [type, setType] = useState(data.types[0]?.value || "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !subject.trim() || !body.trim()) return;
    setBusy(true);
    setError("");
    setSent("");
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: refNo, type, subject, body }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setSent(d.number);
        setSubject("");
        setBody("");
        onSent();
      } else {
        setError(d.error || "Could not send your request. Please try again.");
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setBusy(false);
  }

  const text: React.CSSProperties = { fontSize: 13, lineHeight: 1.6, color: "var(--c-mid)", margin: 0 };
  const ready = !busy && !!subject.trim() && !!body.trim();

  return (
    <>
      <div style={{ ...card, marginTop: "1rem" }}>
        <p style={sectionTitle}>{data.mode === "plan" ? "Get support" : "Report a fault"}</p>
        <p style={{ ...text, marginBottom: "1rem" }}>
          {data.mode === "plan"
            ? `${data.responseLabel}. We count business hours only: ${data.businessHours}.`
            : `Faults in what we delivered are fixed free until ${data.warrantyEndsAt ? day(data.warrantyEndsAt) : "your warranty ends"}. New features and changes aren't covered.`}
          {data.improvements &&
            ` You've used ${data.improvements.used} of your ${data.improvements.included} improvements this month.`}
        </p>

        {sent && (
          <p role="status" style={{ ...text, color: TEAL, fontWeight: 600, marginBottom: "0.75rem" }}>
            We have your request. Its number is {sent}.
          </p>
        )}

        <form onSubmit={submit}>
          {data.types.length > 1 && (
            <label style={{ display: "block", marginBottom: "0.75rem" }}>
              <span style={label}>What is it?</span>
              <select style={input} value={type} onChange={e => setType(e.target.value)}>
                {data.types.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
          )}
          <label style={{ display: "block", marginBottom: "0.75rem" }}>
            <span style={label}>Title</span>
            <input style={input} value={subject} maxLength={120} onChange={e => setSubject(e.target.value)} />
          </label>
          <label style={{ display: "block" }}>
            <span style={label}>Details</span>
            <textarea style={{ ...input, minHeight: 100, resize: "vertical" }} value={body} maxLength={4000}
              onChange={e => setBody(e.target.value)}
              placeholder="What happened, or what you need. Please don't include passwords or keys." />
          </label>
          {error && <p role="alert" style={{ color: "#dc2626", fontSize: 13, margin: "0.5rem 0 0" }}>{error}</p>}
          <button type="submit" disabled={!ready} style={{
            marginTop: 10, padding: "0.6rem 1.1rem", borderRadius: 9, border: "none", background: "var(--c-dark)",
            color: "var(--c-card)", fontWeight: 700, fontSize: 13, fontFamily: "inherit",
            display: "inline-flex", alignItems: "center", gap: 7,
            cursor: ready ? "pointer" : "default", opacity: ready ? 1 : 0.6,
          }}>
            {busy ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
            {busy ? "Sending…" : "Send request"}
          </button>
        </form>

        {data.requests.length > 0 && (
          <div style={{ marginTop: "1.5rem" }}>
            <p style={sectionTitle}>Your requests</p>
            {data.requests.map((r, i) => (
              <div key={r.number} style={{ padding: "0.6rem 0", borderTop: i ? "1px solid var(--c-border, #e2e8f0)" : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: "var(--c-dark)" }}>{r.subject}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: TEAL, whiteSpace: "nowrap" }}>{r.status}</span>
                </div>
                <p style={{ fontSize: 12, color: "var(--c-light)", margin: "2px 0 0" }}>
                  {r.number} · {r.type} · {day(r.createdAt)}
                  {r.respondedAt ? ` · replied ${day(r.respondedAt)}` : r.replyBy ? ` · reply by ${r.replyBy}` : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {data.mode === "plan" && (
        <div style={{ ...card, marginTop: "1rem" }}>
          <p style={sectionTitle}>Monthly security checks</p>
          {data.checks.length === 0 && <p style={text}>Your checks appear here once each month&apos;s is finished.</p>}
          {data.checks.map(c => (
            <details key={c.period} style={{ padding: "0.4rem 0" }}>
              <summary style={{ fontSize: 14, color: "var(--c-dark)", cursor: "pointer" }}>
                {month(c.period)}
                <span style={{ fontSize: 12, color: "var(--c-light)", marginLeft: 8 }}>
                  {c.items.filter(i => i.done).length} of {c.items.length} done, finished {day(c.completedAt)}
                </span>
              </summary>
              {c.items.map(i => (
                <p key={i.label} style={{ ...text, display: "flex", gap: 8, alignItems: "center", margin: "6px 0 0 14px" }}>
                  <CheckCircle size={14} color={i.done ? TEAL : "var(--c-border, #e2e8f0)"} />
                  {i.label}{i.done ? "" : " (not done this month)"}
                </p>
              ))}
            </details>
          ))}
        </div>
      )}
    </>
  );
}
