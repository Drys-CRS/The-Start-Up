import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { adminLinkHtml, planOfferHtml, planStartedHtml, portalLinkHtml, reviewConfirmationHtml, statusHtml, supportReceivedHtml } from "@/lib/email";

export const dynamic = "force-dynamic";
export const metadata = { title: "Email design" };

// What customers actually receive.
//
// These call the same html builders the senders call, so the preview cannot
// drift from the real thing: changing a template changes this page. Rendered
// in iframes because an email is a whole document, styles and all, and
// dropping that into the admin page would leak its styles into ours.
const SAMPLES: { name: string; subject: string; note: string; html: string }[] = [
  {
    name: "Portal sign-in link",
    subject: "Your sign-in link",
    note: "The one-time link a customer requests at /status.",
    html: portalLinkHtml({ to: "someone@example.com", token: "example-token", projects: 1 }),
  },
  {
    name: "Admin sign-in link",
    subject: "Your admin sign-in link",
    note: "Same, for the two addresses on the admin allowlist.",
    html: adminLinkHtml({ to: "you@cyberretaliatorsolutions.com", token: "example-token" }),
  },
  {
    name: "Status update",
    subject: "Your build update",
    note: "Sent when a deal changes stage. The teal callout is the next action.",
    html: statusHtml({ stageLabel: "Deposit Paid", ref: "SL-12345678" }),
  },
  {
    name: "Review requested",
    subject: "Your Readiness Review request: payment link",
    note: "Sent as soon as someone requests a review, with their payment link.",
    html: reviewConfirmationHtml({ company: "Example Firm", ref: "RR-12345678", payUrl: "https://example.com" }),
  },
  {
    name: "Review booked",
    subject: "Your review update",
    note: "Sent when a review is paid for.",
    html: statusHtml({ stageLabel: "Review Paid", ref: "RR-12345678" }),
  },
  {
    name: "Support request received",
    subject: "SR-1001: Report is blank (SL-12345678)",
    note: "Sent when a client sends a support request, with the time we will reply by.",
    html: supportReceivedHtml({
      ref: "SL-12345678",
      request: { number: 1001, subject: "Report is blank", response_due_at: "2026-12-07T18:30:00Z" },
    }),
  },
  {
    name: "Plan offer",
    subject: "Keep your system secure and running",
    note: "Sent from a delivered deal, to invite the client to choose a plan.",
    html: planOfferHtml({ company: "Example Firm", ref: "SL-12345678" }),
  },
  {
    name: "Plan started",
    subject: "Your Managed plan has started",
    note: "Sent when a client starts a plan.",
    html: planStartedHtml({ planName: "Managed", amountCents: 75000, minTermEndsAt: "2027-03-01T12:00:00Z", ref: "SL-12345678" }),
  },
];

export default function EmailPreview() {
  return (
    <>
      <Link
        href="/admin/emails"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All email
      </Link>

      <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">Email design</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Rendered from the same code that sends them, so this is what lands in an inbox. The logo loads from the
        live site, which is also how it will load for the recipient.
      </p>

      <div className="mt-6 space-y-6">
        {SAMPLES.map(s => (
          <section key={s.name}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{s.name}</h2>
              <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                Subject: {s.subject}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{s.note}</p>
            <iframe
              title={s.name}
              srcDoc={s.html}
              className="mt-2 h-[620px] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700"
              sandbox=""
            />
          </section>
        ))}
      </div>
    </>
  );
}
