"use client";

import { useState, useTransition } from "react";
import { resyncPlan } from "./actions";

export default function ResyncButton({ subscriptionId }: { subscriptionId: string }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setMessage((await resyncPlan(subscriptionId)).message))}
        className="text-xs font-semibold text-teal-600 hover:underline disabled:opacity-50 dark:text-teal-400"
      >
        {pending ? "Checking…" : "Check Stripe"}
      </button>
      {message && <span className="text-xs text-slate-500 dark:text-slate-400">{message}</span>}
    </span>
  );
}
