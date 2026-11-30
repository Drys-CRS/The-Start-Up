"use client";
import { useEffect, useState } from "react";
import { CheckCircle, ArrowRight } from "lucide-react";

const TEAL = "#14b8a6";

type Copy = { title: string; body: string; steps: string[]; link: string };

const BUILD: Copy = {
  title: "Payment Received",
  body: "Your agreement is signed and your payment is confirmed. The Start Up team will be in touch within one business day.",
  steps: [
    "You'll get a payment receipt from Stripe, plus a confirmation email from us.",
    "We'll email you within one business day about getting started.",
    "Your 30-day build clock starts on the agreed start date.",
  ],
  link: "Track your build status",
};

// What was paid for comes from the link Stripe returns to. It only changes the
// wording: the webhook is what records a payment.
const COPY: Record<string, Copy> = {
  mvp: {
    ...BUILD,
    body: "Your payment is confirmed. Your build is moving ahead.",
    steps: ["You'll get a payment receipt from Stripe, plus a confirmation email from us.", "We'll keep you posted as the build progresses."],
  },
  balance: {
    ...BUILD,
    body: "Your final payment is confirmed. Thank you for building with us.",
    steps: ["You'll get a payment receipt from Stripe, plus a confirmation email from us."],
    link: "Open your portal",
  },
  full: {
    title: "Your Review Is Booked",
    body: "Your payment is confirmed. We'll email you within one business day to arrange access to your tool.",
    steps: [
      "You'll get a payment receipt from Stripe, plus a confirmation email from us.",
      "We arrange access together. Please don't email passwords or keys.",
      "Your review week starts once we have the access we need.",
    ],
    link: "Track your review",
  },
  handover: {
    title: "Delivered, and Your Plan Has Started",
    body: "Your final payment is confirmed and your monthly plan is active. We've emailed you the details.",
    steps: [
      "Faults in what we delivered are fixed free during your warranty.",
      "Use your portal to ask for support, see your plan, or update your card.",
    ],
    link: "Open your portal",
  },
  plan: {
    title: "Your Plan Has Started",
    body: "Your payment is confirmed and your plan is active. We've emailed you the details.",
    steps: [
      "Stripe emails you a receipt every month.",
      "Use your portal to see your plan or update your card.",
    ],
    link: "Open your portal",
  },
};

export default function PaidPage() {
  const [ref, setRef] = useState("");
  const [copy, setCopy] = useState<Copy>(BUILD);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setRef(p.get("ref") || "");
    setCopy(COPY[p.get("type") || ""] || BUILD);
  }, []);
  const statusHref = `/status${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`;

  return (
    <main style={{
      minHeight: "100vh", background: "var(--c-page)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem",
    }}>
      <div style={{
        background: "var(--c-card)", borderRadius: 16, padding: "3rem 2.5rem",
        maxWidth: 480, width: "100%", textAlign: "center",
        boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
      }}>
        <CheckCircle size={56} color={TEAL} style={{ margin: "0 auto 1.25rem" }} />
        <h1 style={{ fontSize: 24, fontWeight: 800, color: "var(--c-dark)", margin: "0 0 0.5rem" }}>
          {copy.title}
        </h1>
        <p style={{ color: "var(--c-mid)", fontSize: 15, lineHeight: 1.6, margin: "0 0 1.75rem" }}>
          {copy.body}
        </p>

        <div style={{
          background: "var(--c-teal-soft)", border: `1.5px solid ${TEAL}40`,
          borderRadius: 12, padding: "1.25rem", textAlign: "left",
        }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: "var(--c-teal-text)", margin: "0 0 0.75rem" }}>
            WHAT HAPPENS NEXT
          </p>
          {copy.steps.map((step, i) => (
            <div key={i} style={{ display: "flex", gap: 10, marginBottom: 8 }}>
              <span style={{ fontWeight: 700, color: TEAL, flexShrink: 0 }}>{i + 1}.</span>
              <span style={{ fontSize: 13, color: "var(--c-mid)" }}>{step}</span>
            </div>
          ))}
        </div>

        <a href={statusHref} style={{
          marginTop: "1.5rem", display: "inline-flex", alignItems: "center", gap: 8,
          background: TEAL, color: "#fff", textDecoration: "none", fontWeight: 700,
          fontSize: 14, padding: "0.75rem 1.5rem", borderRadius: 10,
        }}>
          {copy.link} <ArrowRight size={16} />
        </a>
      </div>
    </main>
  );
}
