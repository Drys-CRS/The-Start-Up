"use client";

import { useState, useTransition } from "react";
import { CHECKLIST, type CheckItem } from "@/lib/security-checklist";
import {
  addTime, changeRequestStatus, countAsImprovement, markAnswered, openForClient, recordCheck, replyToRequest,
  type SupportActionResult,
} from "./actions";

// The interactive parts of the support, plan and deal pages. Option lists are
// passed in, because lib/support reads the database and can't run in a browser.

type Options = { value: string; label: string }[];

const box =
  "w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100 dark:focus:ring-teal-900";
const primary =
  "inline-flex items-center justify-center rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700 transition-colors";
const secondary =
  "inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-600 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50 transition-colors";
const panel = "rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4";

function useAction() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<SupportActionResult | null>(null);
  const run = (fn: () => Promise<SupportActionResult>, after?: () => void) =>
    start(async () => {
      setResult(null);
      const r = await fn();
      setResult(r);
      if (r.ok) after?.();
    });
  return { pending, result, run };
}

const Result = ({ result }: { result: SupportActionResult | null }) =>
  result ? (
    <p role="status" className={`mt-2 text-sm ${result.ok ? "text-teal-700 dark:text-teal-300" : "text-red-600 dark:text-red-400"}`}>
      {result.message}
    </p>
  ) : null;

export function RequestActions({ id, status, statuses, answered, onPlan, counted }: {
  id: string;
  status: string;
  statuses: Options;
  answered: boolean;
  onPlan: boolean;
  counted: boolean;
}) {
  const { pending, result, run } = useAction();
  const [reply, setReply] = useState("");
  const [next, setNext] = useState(status);

  return (
    <div className={`${panel} space-y-4`}>
      <div>
        <textarea
          value={reply} onChange={e => setReply(e.target.value)} rows={5} className={box} aria-label="Reply"
          placeholder="Reply to the client. It's sent from support@ with your sign-off."
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button onClick={() => run(() => replyToRequest(id, reply), () => setReply(""))} disabled={pending || !reply.trim()} className={primary}>
            {pending ? "Working…" : "Send reply"}
          </button>
          {!answered && (
            <button onClick={() => run(() => markAnswered(id))} disabled={pending} className={secondary}>
              Mark as answered
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <select value={next} onChange={e => setNext(e.target.value)} className={`${box} max-w-[220px]`} aria-label="Status">
          {statuses.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <button onClick={() => run(() => changeRequestStatus(id, next))} disabled={pending || next === status} className={secondary}>
          Change status
        </button>
        {onPlan && (
          <button onClick={() => run(() => countAsImprovement(id, !counted))} disabled={pending} className={secondary}>
            {counted ? "Don't count as an improvement" : "Count as an improvement"}
          </button>
        )}
      </div>
      <Result result={result} />
    </div>
  );
}

export function TimeForm({ refNo, requestId, categories, defaultCategory, today }: {
  refNo: string;
  requestId?: string;
  categories: Options;
  defaultCategory: string;
  today: string;
}) {
  const { pending, result, run } = useAction();
  const empty = { hours: "", category: defaultCategory, workDate: today, note: "" };
  const [f, setF] = useState(empty);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <div className={panel}>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-[100px_190px_160px_1fr_auto]">
        <input value={f.hours} onChange={set("hours")} inputMode="decimal" placeholder="Hours" aria-label="Hours" className={box} />
        <select value={f.category} onChange={set("category")} aria-label="Category" className={box}>
          {categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <input type="date" value={f.workDate} max={today} onChange={set("workDate")} aria-label="Date worked" className={box} />
        <input value={f.note} onChange={set("note")} placeholder="What you did" aria-label="Note" className={box} />
        <button
          onClick={() => run(() => addTime({ refNo, requestId }, f), () => setF({ ...empty, category: f.category, workDate: f.workDate }))}
          disabled={pending || !f.hours.trim()}
          className={primary}
        >
          Log time
        </button>
      </div>
      <Result result={result} />
    </div>
  );
}

export function OpenRequestForm({ refNo, types }: { refNo: string; types: Options }) {
  const { pending, result, run } = useAction();
  const empty = { type: types[0]?.value || "", subject: "", body: "" };
  const [f, setF] = useState(empty);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <div className={`${panel} space-y-2`}>
      <div className="grid gap-2 sm:grid-cols-[240px_1fr]">
        <select value={f.type} onChange={set("type")} aria-label="Type" className={box}>
          {types.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <input value={f.subject} onChange={set("subject")} maxLength={120} placeholder="Title" aria-label="Title" className={box} />
      </div>
      <textarea value={f.body} onChange={set("body")} rows={3} placeholder="What the client asked for" aria-label="Details" className={box} />
      <button
        onClick={() => run(() => openForClient(refNo, f), () => setF(empty))}
        disabled={pending || !f.subject.trim() || !f.body.trim()}
        className={secondary}
      >
        Open request
      </button>
      <Result result={result} />
    </div>
  );
}

/** One month's checklist. Give it a key of the month, so changing month resets it. */
export function ChecklistForm({ planId, period, saved }: { planId: string; period: string; saved: CheckItem[] }) {
  const { pending, result, run } = useAction();
  const [items, setItems] = useState<Record<string, { done: boolean; note: string }>>(() =>
    Object.fromEntries(
      CHECKLIST.map(c => {
        const s = saved.find(i => i.key === c.key);
        return [c.key, { done: !!s?.done, note: s?.note || "" }];
      }),
    ),
  );
  const set = (key: string, change: Partial<{ done: boolean; note: string }>) =>
    setItems(prev => ({ ...prev, [key]: { ...prev[key], ...change } }));

  return (
    <div className={panel}>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {CHECKLIST.map(c => (
          <li key={c.key} className="grid gap-2 py-3 sm:grid-cols-[1fr_280px] sm:items-center">
            <label className="flex items-start gap-3">
              <input
                type="checkbox" checked={items[c.key].done} onChange={e => set(c.key, { done: e.target.checked })}
                className="mt-1 h-4 w-4 flex-none accent-teal-500"
              />
              <span>
                <span className="block text-sm font-medium text-slate-900 dark:text-white">{c.label}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{c.how}</span>
              </span>
            </label>
            <input
              value={items[c.key].note} onChange={e => set(c.key, { note: e.target.value })} maxLength={500}
              placeholder="Note (the client can't see this)" aria-label={`Note for ${c.label}`} className={box}
            />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => run(() => recordCheck(planId, period, items, false))} disabled={pending} className={secondary}>
          Save draft
        </button>
        <button onClick={() => run(() => recordCheck(planId, period, items, true))} disabled={pending} className={primary}>
          Finish and show the client
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">A finished month can&apos;t be changed.</p>
      <Result result={result} />
    </div>
  );
}
