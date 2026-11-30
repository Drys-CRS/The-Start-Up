import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import { BUSINESS_HOURS, PLANS, PLAN_MIN_MONTHS, priceFor, usd } from "@/lib/pricing";
import { CHECKLIST } from "@/lib/security-checklist";
import { SITE_URL } from "@/lib/site";

// The monthly plans. Prices, allowances and reply times come from lib/pricing.
// The checks are the actual list we work through, so the page can't promise
// one we don't do. The terms (section 11) say the same things in full.

const FROM = usd(Math.min(...Object.values(PLANS).map(p => p.monthlyUsd)));
const DESCRIPTION = `We host your system, keep it updated and backed up, check its security every month and keep improving it. From ${FROM} a month.`;

export const metadata: Metadata = {
  title: "Managed Systems",
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/managed-systems` },
  openGraph: { title: "Managed Systems", description: DESCRIPTION, url: "/managed-systems", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "The Start Up" }] },
  twitter: { card: "summary_large_image", title: "Managed Systems", description: DESCRIPTION },
};

const INCLUDED: [string, string][] = [
  ["Hosting", "On our standard setup. If your system can't run there, we agree with you in writing how it will be hosted before the plan starts."],
  ["Security updates", "We fix known security problems in the software your system relies on."],
  ["Backups", "We confirm them every month, and test restoring one at least once a quarter."],
  ["Changes from your providers", "When the AI models or APIs your system uses change, we keep it working."],
  ["Improvements", "Small, self-contained changes, up to your plan's number each month. We quote anything bigger before we start. Unused ones don't carry over."],
];

const LIMITS = [
  `Cover outside business hours. Our hours are ${BUSINESS_HOURS.label}.`,
  "Fixes by a set time. Reply times are for our first reply, and start when you send a request in your portal.",
  "Penetration tests, certifications, or a promise that you comply with any law.",
  "Other companies' tools and usage charges. You pay for those at cost.",
];

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-16 text-2xl font-semibold tracking-tight">{children}</h2>;
}

export default function ManagedSystemsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Managed Systems",
    description: DESCRIPTION,
    provider: { "@id": `${SITE_URL}/#organization` },
    areaServed: "US",
    offers: Object.values(PLANS).map(p => ({
      "@type": "Offer",
      name: p.name,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: String(p.monthlyUsd),
        priceCurrency: "USD",
        unitCode: "MON",
      },
    })),
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteNav />
      <main className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
        <p className="text-sm font-semibold text-teal-600 dark:text-teal-400">Managed Systems</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Launching it is the start. We keep it secure and running.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-400">
          Software needs updates, backups and someone who notices when it breaks. With a monthly plan, that&apos;s our
          job. You see the results of every monthly security check in your portal.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {Object.values(PLANS).map(p => (
            <section key={p.name} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <p className="mt-2">
                <span className="text-3xl font-semibold tabular-nums">{usd(p.monthlyUsd)}</span>{" "}
                <span className="text-sm text-slate-600 dark:text-slate-400">a month</span>
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {[
                  `${p.improvementsPerMonth} improvements a month`,
                  p.responseLabel,
                  ...(p.quarterlyRoadmap ? ["A roadmap every quarter"] : []),
                  "Everything listed below",
                ].map(point => (
                  <li key={point} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 flex-none text-teal-500" strokeWidth={2.5} /> {point}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          Each plan covers one system. {PLAN_MIN_MONTHS}-month minimum, then month to month until you cancel. See the{" "}
          <Link href="/terms" className="font-medium text-teal-700 underline dark:text-teal-400">full terms</Link>.
        </p>

        <H2>What both plans include</H2>
        <dl className="mt-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {INCLUDED.map(([term, body]) => (
            <div key={term} className="py-4 sm:flex sm:gap-6">
              <dt className="shrink-0 text-sm font-semibold sm:w-56">{term}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:mt-0">{body}</dd>
            </div>
          ))}
        </dl>

        <H2>What we check every month</H2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Every client gets the same checks. Your portal shows what was done and anything that wasn&apos;t.
        </p>
        <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {CHECKLIST.map(c => (
            <li key={c.key} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <Check className="mt-0.5 h-4 w-4 flex-none text-teal-500" strokeWidth={2.5} /> {c.label}
            </li>
          ))}
        </ul>

        <H2>What isn&apos;t included</H2>
        <ul className="mt-5 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {LIMITS.map(l => <li key={l}>{l}</li>)}
        </ul>

        <H2>How to get a plan</H2>
        <div className="mt-5 grid gap-8 sm:grid-cols-2">
          <div>
            <h3 className="text-base font-semibold">You already have a system</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Start with a Readiness Review ({usd(priceFor("review").total)}). We need to know a system before we can look
              after it. Once the review is delivered, you can choose a plan in your portal.
            </p>
            <Link href="/readiness-review"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-teal-400">
              Book a review <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div>
            <h3 className="text-base font-semibold">You need a new one</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Every 30-Day Build ({usd(priceFor("promo").total)}) comes with a plan. It starts at delivery, and nothing
              monthly is charged before then.
            </p>
            <Link href="/calculator?step=buildplan"
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:border-slate-500 dark:border-slate-600">
              Start a build <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
        <p className="mt-8 text-sm text-slate-600 dark:text-slate-400">
          Already a client?{" "}
          <Link href="/status" className="font-medium text-teal-700 underline dark:text-teal-400">Sign in to your portal</Link>.
        </p>
      </main>
    </div>
  );
}
