import Link from "next/link";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import SiteNav from "./SiteNav";
import { getFaqs } from "@/lib/faqs";
import { ADVANCED, PLANS, PLAN_MIN_MONTHS, WARRANTY_DAYS, priceFor, usd } from "@/lib/pricing";
import { CHECKLIST } from "@/lib/security-checklist";
import { VERTICALS } from "@/lib/verticals";

// The home page: what we do, the three offers, and what each one costs.
//
// Every price, allowance and term comes from lib/pricing, which is also what
// checkout charges and the agreement says. The monthly checks are the real
// checklist. Nothing fades in on scroll: that is one of the clearest tells of a
// generated site, and it slows down reading.

const BUILD = priceFor("promo");
const ADV = priceFor("advanced");
const REVIEW = priceFor("review");
const FROM = usd(Math.min(...Object.values(PLANS).map(p => p.monthlyUsd)));

const OFFERS = [
  {
    verb: "Secure",
    name: "Readiness Review",
    body: "Already have a tool? We review its security and reliability in one week, fix the critical problems we can in that time, and tell you what's left.",
    price: usd(REVIEW.total),
    note: "Fixed price, paid upfront",
    href: "/readiness-review",
    link: "See what we check",
  },
  {
    verb: "Build",
    name: "30-Day Build",
    body: "Need something new? We build one core workflow from start to finish, live in 30 days, for a fixed price.",
    price: usd(BUILD.total),
    note: "Plus a monthly plan from delivery",
    href: "#build",
    link: "See what you get",
  },
  {
    verb: "Run",
    name: "Managed Systems",
    body: "After we've built or reviewed it, we host it, update it, back it up and improve it every month.",
    price: `From ${FROM}`,
    note: `A month, ${PLAN_MIN_MONTHS}-month minimum`,
    href: "/managed-systems",
    link: "Compare the plans",
  },
];

const BUILD_INCLUDES = [
  ["One core workflow, built and tested", "A working system your team uses, not a demo."],
  ["Set up around how you work", "We shape it to your process, not the other way around."],
  ["The integrations it needs", "Usually email, your calendar or the CRM you already have."],
  ["One reporting dashboard", "With the numbers you actually check."],
  ["Recorded training and handover notes", "Yours to keep, with what a developer needs to take over."],
  [`A ${WARRANTY_DAYS}-day warranty`, "We fix faults in what we delivered, free."],
];

const PROMISES = [
  ["You know the price first", "Every price is on this page. What you sign is what you pay."],
  ["Late because of us? You get a month free", "If a 30-Day Build is late and it's our fault, the first month of your plan is free."],
  ["You own what we build", "The system, the data and the notes are yours once the build is paid for."],
  ["No sales call", "You can book a review or start a build online. Only Advanced starts with a call."],
];

const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 hover:border-slate-500 dark:border-slate-600 dark:text-slate-200";
const textLink = "font-medium text-teal-700 hover:underline dark:text-teal-400";
const muted = "text-slate-600 dark:text-slate-400";

export default function OfferPage() {
  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <SiteNav />

      <main className="mx-auto max-w-6xl px-5">
        {/* Hero */}
        <section className="max-w-3xl py-16 sm:py-24">
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">
            We build, secure and run the systems your business depends on.
          </h1>
          <p className={`mt-6 max-w-2xl text-lg leading-relaxed ${muted}`}>
            Did someone build a tool with AI or a no-code app, and now it holds client records? We make it safe. Need
            something new? We build it in 30 days. Then we look after it every month.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/readiness-review" className={primary}>
              Book a Readiness Review: {usd(REVIEW.total)} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/calculator?step=buildplan" className={secondary}>Start a build</Link>
          </div>
          <p className={`mt-4 text-sm ${muted}`}>Fixed prices. Book a review or start a build without a call.</p>
        </section>

        {/* The three offers */}
        <section aria-label="What we do" className="grid border-y border-slate-200 dark:border-slate-800 lg:grid-cols-3 lg:divide-x lg:divide-slate-200 lg:dark:divide-slate-800">
          {OFFERS.map((o, i) => (
            <div key={o.name}
              className={`flex flex-col py-8 ${i === 0 ? "lg:pr-8" : "border-t border-slate-200 dark:border-slate-800 lg:border-t-0 lg:px-8"}`}>
              <h2 className="text-3xl font-semibold tracking-tight text-teal-700 dark:text-teal-400">{o.verb}</h2>
              <p className="mt-1 text-sm font-semibold">{o.name}</p>
              <p className={`mt-4 flex-1 text-[15px] leading-relaxed ${muted}`}>{o.body}</p>
              <p className="mt-6 text-2xl font-semibold tabular-nums">{o.price}</p>
              <p className={`text-sm ${muted}`}>{o.note}</p>
              <Link href={o.href} className={`mt-4 text-sm ${textLink}`}>{o.link}</Link>
            </div>
          ))}
        </section>

        {/* Who it is for */}
        <section className="grid gap-8 py-20 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">For firms trusted with client records</h2>
            <p className={`mt-4 max-w-md text-[15px] leading-relaxed ${muted}`}>
              If client records leak, you could lose clients, or have to answer to a regulator. See what that means for
              your kind of firm. If yours isn&apos;t listed, we can still help.
            </p>
          </div>
          <ul className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {VERTICALS.map(v => (
              <li key={v.slug}>
                <Link href={`/for/${v.slug}`} className="group flex items-center justify-between gap-4 py-5">
                  <span>
                    <span className="block text-lg font-semibold group-hover:text-teal-700 dark:group-hover:text-teal-400">
                      {v.plural.charAt(0).toUpperCase() + v.plural.slice(1)}
                    </span>
                    <span className={`mt-0.5 block text-sm ${muted}`}>{v.rule.title}</span>
                  </span>
                  <ArrowRight className="h-5 w-5 flex-none text-slate-400 group-hover:text-teal-500" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* The monthly checks */}
        <section className="rounded-3xl bg-slate-900 p-7 text-slate-100 sm:p-12">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-white">Security checks you can see</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-300">
                Every client on a plan gets the same checks each month. Your portal shows what was done and anything
                that wasn&apos;t.
              </p>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-300">
                The checks lower your risk but can&apos;t remove it. They aren&apos;t a penetration test or a
                certification, and they don&apos;t make you compliant with any law.
              </p>
              <Link href="/managed-systems" className="mt-6 inline-block text-sm font-semibold text-teal-300 hover:underline">
                See what the plans include
              </Link>
            </div>
            <ul className="grid content-start gap-x-6 gap-y-3 sm:grid-cols-2">
              {CHECKLIST.map(c => (
                <li key={c.key} className="flex gap-2.5 text-sm text-slate-200">
                  <Check className="mt-0.5 h-4 w-4 flex-none text-teal-400" strokeWidth={2.5} /> {c.label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* The build */}
        <section id="build" className="scroll-mt-24 py-20">
          <h2 className="text-3xl font-semibold tracking-tight">What you get with a 30-Day Build</h2>
          <p className={`mt-4 max-w-2xl text-[15px] leading-relaxed ${muted}`}>
            The 30 days start when you&apos;ve signed your Build Plan and paid the deposit. We build one core workflow
            properly. Anything else goes on a list for later, so it can&apos;t delay your launch.
          </p>
          <dl className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {BUILD_INCLUDES.map(([term, body]) => (
              <div key={term}>
                <dt className="font-semibold">{term}</dt>
                <dd className={`mt-1 text-sm leading-relaxed ${muted}`}>{body}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/calculator?step=buildplan" className={primary}>Start a build <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/calculator" className={secondary}>Run the free sales audit</Link>
            <Link href="/crm-demo" className={secondary}>Try a demo</Link>
          </div>
          <p className={`mt-6 text-sm ${muted}`}>
            Want to see something we&apos;ve built? Read about{" "}
            <Link href="/case-study/am-portal" className={textLink}>the sales portal we built for a cyber security reseller</Link>,
            including what we&apos;d do differently.
          </p>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-24 border-t border-slate-200 py-20 dark:border-slate-800">
          <h2 className="text-3xl font-semibold tracking-tight">Pricing</h2>
          <p className={`mt-4 max-w-2xl text-[15px] leading-relaxed ${muted}`}>
            Builds and Advanced projects come with a monthly plan that starts at delivery. Nothing monthly is charged
            before then.
          </p>

          <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            <PriceRow name={REVIEW.name} price={usd(REVIEW.total)} href="/readiness-review" action="Book a review">
              Paid upfront. One week, starting once we have access. A plan is optional afterwards.
            </PriceRow>
            <PriceRow name={BUILD.name} price={usd(BUILD.total)} href="/calculator?step=buildplan" action="Start a build">
              {usd(BUILD.deposit)} to start, {usd(BUILD.mvp)} when you approve the MVP plan and {usd(BUILD.balance)} on
              delivery. Includes a {WARRANTY_DAYS}-day warranty. Comes with a monthly plan.
            </PriceRow>
            <PriceRow name="Advanced" price={usd(ADV.total)} href="/calculator?step=buildplan" action="Request a scoping call">
              <span className="block">{ADVANCED.summary}</span>
              <span className="mt-2 block">
                {usd(ADV.deposit)} to start and {usd(ADV.balance)} on handover. Comes with a monthly plan. Choose Advanced on
                the form, and we reply within one business day. What we need from you:
              </span>
              <span className="mt-1 block">{ADVANCED.requires.join(" ")}</span>
              <span className="mt-2 block">{ADVANCED.caveat}</span>
            </PriceRow>
            {Object.values(PLANS).map(p => (
              <PriceRow key={p.name} name={`${p.name} plan`} price={usd(p.monthlyUsd)} unit="a month" href="/managed-systems" action="See what's included">
                {p.improvementsPerMonth} improvements a month. {p.responseLabel}.{p.quarterlyRoadmap ? " A roadmap every quarter." : ""}{" "}
                Includes hosting, security updates and backups. {PLAN_MIN_MONTHS}-month minimum, then month to month.
              </PriceRow>
            ))}
          </div>
          <p className={`mt-4 text-sm ${muted}`}>Other companies&apos; tools, such as paid APIs, aren&apos;t included. You pay for those at cost.</p>

          <dl className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {PROMISES.map(([term, body]) => (
              <div key={term}>
                <dt className="font-semibold">{term}</dt>
                <dd className={`mt-1 text-sm leading-relaxed ${muted}`}>{body}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Questions. <details> keeps every answer in the page for search engines. */}
        <section id="questions" className="scroll-mt-24 border-t border-slate-200 py-20 dark:border-slate-800">
          <h2 className="text-3xl font-semibold tracking-tight">Questions</h2>
          <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {getFaqs().map(f => (
              <details key={f.q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <ChevronDown className="h-5 w-5 flex-none text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <p className={`max-w-3xl pb-6 text-[15px] leading-relaxed ${muted}`}>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function PriceRow({ name, price, unit, href, action, children }) {
  return (
    <div className="grid gap-3 py-6 lg:grid-cols-[220px_1fr_auto] lg:gap-8">
      <div>
        <h3 className="font-semibold">{name}</h3>
        <p className="mt-1 text-2xl font-semibold tabular-nums">
          {price} {unit && <span className={`text-sm font-normal ${muted}`}>{unit}</span>}
        </p>
      </div>
      <div className={`max-w-2xl text-sm leading-relaxed ${muted}`}>{children}</div>
      <Link href={href} className={`text-sm lg:w-44 lg:text-right ${textLink}`}>{action}</Link>
    </div>
  );
}
