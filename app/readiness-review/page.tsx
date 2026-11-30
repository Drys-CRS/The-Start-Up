import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import ReviewIntakeForm from "@/components/ReviewIntakeForm";
import { priceFor, usd } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";

// The Production Readiness Review: what it covers, what it does not, and the
// form that books it.
//
// The limits matter as much as the promises here. This is a review by the
// people who will fix what they find. It is not a penetration test or a
// certification, and a firm that needs one of those must not buy this by
// mistake, so the page says so plainly, and so do the form and the terms.

const PRICE = priceFor("review");
const DESCRIPTION =
  `A one-week, fixed-price security and reliability review of a tool you built or bought. We fix the critical problems we can within the week. ${usd(PRICE.total)}, no call required.`;

export const metadata: Metadata = {
  title: "Production Readiness Review",
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/readiness-review` },
  openGraph: { title: "Production Readiness Review", description: DESCRIPTION, url: "/readiness-review", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "The Start Up" }] },
  twitter: { card: "summary_large_image", title: "Production Readiness Review", description: DESCRIPTION },
};

const CHECKS: [string, string][] = [
  ["Who can get in", "How people sign in, what each person can see and change, and what happens when someone leaves."],
  ["What is exposed", "Whether anyone can reach records without signing in, or see another client's records."],
  ["Passwords and keys", "Whether the passwords and keys the tool relies on are stored where visitors or former staff could find them."],
  ["Backups", "Whether there are backups, what they cover, and whether they can actually be restored."],
  ["Updates", "Whether the software it depends on is out of date or has known security problems."],
  ["When it breaks", "Whether anyone would know it had failed, and what happens to the work in progress."],
];

const RECEIVE: [string, string][] = [
  ["A written report", "Every finding in plain English, ranked by how serious it is, with what it means for your firm."],
  ["Critical problems fixed", "We fix the critical findings that can be fixed within the week without rebuilding the tool, then check that each fix worked."],
  ["A fixed price for anything bigger", "If a critical problem needs more than that, we tell you what it is, how to limit the risk for now, and what it would cost to fix. You decide."],
  ["An ordered list of the rest", "What to deal with next and what can wait, so you or any developer can act on it."],
];

const STEPS: [string, string][] = [
  ["Tell us about the tool and pay", "The form below takes about five minutes."],
  ["We arrange access", "We email you within one business day. We ask for the least access that will do the job, and never for passwords by email."],
  ["We review and fix", "One week, starting once we have the access we need."],
  ["You get the report", "With what we fixed and what is left. Reply with any questions."],
];

const LIMITS = [
  "It is not a penetration test. We don't simulate an attack on your systems.",
  "It is not a certification or an audit, and it doesn't make your firm compliant with any law or standard.",
  "It is not legal advice. Your lawyer or compliance adviser should decide what rules apply to you.",
  "No review finds everything. It lowers your risk and can't remove it.",
];

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-14 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{children}</h2>;
}

function Rows({ items }: { items: [string, string][] }) {
  return (
    <dl className="mt-6 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
      {items.map(([term, body]) => (
        <div key={term} className="py-4 sm:flex sm:gap-6">
          <dt className="shrink-0 text-sm font-semibold text-slate-900 dark:text-white sm:w-52">{term}</dt>
          <dd className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:mt-0">{body}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function ReadinessReviewPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: PRICE.name,
    description: DESCRIPTION,
    provider: { "@id": `${SITE_URL}/#organization` },
    areaServed: "US",
    offers: {
      "@type": "Offer",
      price: String(PRICE.total),
      priceCurrency: "USD",
      url: `${SITE_URL}/readiness-review`,
    },
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteNav />
      <div className="px-5 py-12">
        <main className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold text-teal-600 dark:text-teal-400">
            {PRICE.name}
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Your tool works. Is it safe to run your firm on?
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-600 dark:text-slate-400">
            Tools built quickly, with AI or a no-code platform, often go live before anyone checks who can see the
            data inside. We review yours, fix the critical problems we can within a week, and tell you plainly what is left.
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
            For insurance agencies, accounting and tax firms, law firms, and anyone else keeping client records in a
            tool they built or bought.
          </p>

          <div className="mt-8 flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-3xl font-semibold tabular-nums">{usd(PRICE.total)}</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Fixed price, paid upfront. One week from when we have access. No call required.
              </p>
            </div>
            <a
              href="#request"
              className="inline-flex flex-none items-center justify-center rounded-lg bg-teal-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400"
            >
              Book a review
            </a>
          </div>

          <H2>What we check</H2>
          <Rows items={CHECKS} />

          <H2>What you get</H2>
          <Rows items={RECEIVE} />

          <H2>How it works</H2>
          <ol className="mt-6 space-y-5">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span className="font-mono text-sm font-semibold tabular-nums text-teal-600 dark:text-teal-400">{i + 1}</span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{body}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-8 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Afterwards, you can choose a{" "}
            <Link href="/managed-systems" className="font-medium text-teal-700 underline dark:text-teal-400">monthly plan</Link>{" "}
            and we'll look after the tool for you. It's optional.
          </p>

          <H2>What it is not</H2>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {LIMITS.map(l => <li key={l}>{l}</li>)}
          </ul>

          <div id="request" className="scroll-mt-24">
            <H2>Book your review</H2>
            <div className="mt-6">
              <ReviewIntakeForm />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
