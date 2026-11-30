"use client";
import { useEffect, useState } from "react";
import { track } from "@vercel/analytics";
import { ArrowRight, Check, Loader2, ShieldCheck } from "lucide-react";
import { priceFor, usd } from "@/lib/pricing";

// The request form on /readiness-review. Submitting saves the request and then
// sends the customer to Stripe. If checkout cannot start, the request is still
// saved and the payment link is in their email.

const PRICE = usd(priceFor("review").total);

const VERTICALS = [
  "Insurance agency or brokerage",
  "Accounting or tax firm",
  "Law firm",
  "Something else",
];

const DATA_TYPES = [
  "Names and contact details",
  "Social Security or tax ID numbers",
  "Financial or tax records",
  "Insurance policies or claims",
  "Legal case files",
  "Health information",
  "Payment details",
  "Not sure",
];

const EMPTY = {
  company: "", contact: "", email: "", vertical: "", tool: "", location: "",
  builtWith: "", users: "", concerns: "", dataTypes: [], acceptTerms: false, acceptAuthority: false,
};

const input =
  "w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100 dark:focus:ring-teal-900";
const labelText = "mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300";

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className={labelText}>{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
    </label>
  );
}

export default function ReviewIntakeForm() {
  const [f, setF] = useState(EMPTY);
  const [status, setStatus] = useState("idle"); // idle | sending | saved
  const [error, setError] = useState("");
  const [emailed, setEmailed] = useState(true);

  // Stripe's back link returns here. The request is already saved by then.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("saved")) setStatus("saved");
  }, []);

  const set = k => e => setF(prev => ({ ...prev, [k]: e.target.value }));
  const tick = k => e => setF(prev => ({ ...prev, [k]: e.target.checked }));
  const toggleData = d =>
    setF(prev => ({
      ...prev,
      dataTypes: prev.dataTypes.includes(d) ? prev.dataTypes.filter(x => x !== d) : [...prev.dataTypes, d],
    }));

  const valid =
    f.company.trim() && f.tool.trim() && /^\S+@\S+\.\S+$/.test(f.email.trim()) && f.acceptTerms && f.acceptAuthority;

  async function submit(e) {
    e.preventDefault();
    if (!valid || status === "sending") return;
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error || "Something went wrong. Please try again.");
        setStatus("idle");
        return;
      }
      track("Review Requested");
      if (d.url) {
        window.location.href = d.url;
        return;
      }
      setEmailed(!!d.emailed);
      setStatus("saved");
    } catch {
      setError("Network error. Check your connection and try again.");
      setStatus("idle");
    }
  }

  if (status === "saved") {
    return (
      <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6 dark:border-teal-800 dark:bg-teal-950/40">
        <h3 className="text-lg font-semibold tracking-tight">Your request is saved. It is not paid yet.</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {emailed
            ? "We have emailed you a payment link. Your review is booked once payment goes through."
            : "We could not email your payment link. Write to support@tsu.agency and we will send it to you."}
        </p>
        <button
          type="button"
          onClick={() => { setF(EMPTY); setStatus("idle"); }}
          className="mt-4 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
        >
          Start a new request
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-7"
    >
      <p className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
        Please don&apos;t enter passwords, API keys or client records in this form. We arrange access safely after you
        book.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Company (required)">
          <input className={input} value={f.company} onChange={set("company")} maxLength={120} autoComplete="organization" required />
        </Field>
        <Field label="Your name">
          <input className={input} value={f.contact} onChange={set("contact")} maxLength={120} autoComplete="name" />
        </Field>
        <Field label="Work email (required)">
          <input className={input} type="email" value={f.email} onChange={set("email")} maxLength={200} autoComplete="email" required />
        </Field>
        <Field label="Type of firm">
          <select className={input} value={f.vertical} onChange={set("vertical")}>
            <option value="">Choose one</option>
            {VERTICALS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>
      </div>

      <Field label="What does the tool do? (required)">
        <textarea
          className={input} rows={3} value={f.tool} onChange={set("tool")} maxLength={1500} required
          placeholder="e.g. Clients upload tax documents and our staff track each return."
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="What was it built with?" hint="A guess is fine.">
          <input className={input} value={f.builtWith} onChange={set("builtWith")} maxLength={200} placeholder="e.g. Lovable, Bubble, Airtable, custom code" />
        </Field>
        <Field label="Where is it?" hint="A web address, if it has one.">
          <input className={input} value={f.location} onChange={set("location")} maxLength={300} placeholder="e.g. portal.yourfirm.com" />
        </Field>
      </div>

      <fieldset>
        <legend className={labelText}>What kind of information does it hold?</legend>
        <div className="flex flex-wrap gap-2">
          {DATA_TYPES.map(d => {
            const on = f.dataTypes.includes(d);
            return (
              <button
                type="button" key={d} aria-pressed={on} onClick={() => toggleData(d)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  on
                    ? "border-teal-500 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
                    : "border-slate-300 text-slate-600 hover:border-slate-400 dark:border-slate-600 dark:text-slate-300"
                }`}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />} {d}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Field label="Who uses it?">
        <input className={input} value={f.users} onChange={set("users")} maxLength={200} placeholder="e.g. 8 staff and about 200 clients" />
      </Field>

      <Field label="Is anything worrying you about it?">
        <textarea className={input} rows={2} value={f.concerns} onChange={set("concerns")} maxLength={1500} />
      </Field>

      <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
        <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          <input type="checkbox" checked={f.acceptTerms} onChange={tick("acceptTerms")} className="mt-1 h-4 w-4 flex-none accent-teal-500" />
          <span>
            I agree to the <a href="/terms" target="_blank" className="font-medium text-teal-600 underline dark:text-teal-400">Terms</a>{" "}
            and <a href="/refund-policy" target="_blank" className="font-medium text-teal-600 underline dark:text-teal-400">Refund Policy</a>.
            I understand this review is not a penetration test, a certification or legal advice.
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          <input type="checkbox" checked={f.acceptAuthority} onChange={tick("acceptAuthority")} className="mt-1 h-4 w-4 flex-none accent-teal-500" />
          <span>I have the authority to give The Start Up access to this tool and to have it reviewed and changed.</span>
        </label>
      </div>

      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      <button
        type="submit" disabled={!valid || status === "sending"}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-teal-400 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
      >
        {status === "sending"
          ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving your request…</>
          : <>Continue to payment: {PRICE} <ArrowRight className="h-4 w-4" /></>}
      </button>
      <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 flex-none" /> You pay by card on Stripe. Full refund if you cancel before we start.
      </p>
    </form>
  );
}
