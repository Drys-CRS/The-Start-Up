import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import { PLANS, priceFor, usd } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";
import { VERTICALS } from "@/lib/verticals";

// One page per kind of firm, all from lib/verticals. Any other address is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => VERTICALS.map(v => ({ vertical: v.slug }));

type Props = { params: { vertical: string } };
const find = (slug: string) => VERTICALS.find(v => v.slug === slug);

export function generateMetadata({ params }: Props): Metadata {
  const v = find(params.vertical);
  if (!v) return {};
  const description = `We build, secure and run the systems ${v.plural} depend on. Fixed prices, starting with a one-week review of a tool you already use.`;
  return {
    title: v.title,
    description,
    alternates: { canonical: `${SITE_URL}/for/${v.slug}` },
    openGraph: { title: v.title, description, url: `/for/${v.slug}`, images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "The Start Up" }] },
    twitter: { card: "summary_large_image", title: v.title, description },
  };
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-14 text-2xl font-semibold tracking-tight">{children}</h2>;
}

export default function VerticalPage({ params }: Props) {
  const v = find(params.vertical);
  if (!v) notFound();

  const review = priceFor("review");
  const build = priceFor("promo");
  const options = [
    {
      title: "You already have a tool",
      body: "We review its security in one week, fix the critical problems we can in that time, and tell you what's left.",
      price: usd(review.total),
      href: "/readiness-review",
      link: "About the Readiness Review",
    },
    {
      title: "You need something new",
      body: `${v.build} We build it in 30 days.`,
      price: `${usd(build.total)}, plus a monthly plan from delivery`,
      href: "/#build",
      link: "About the 30-Day Build",
    },
    {
      title: "You want it looked after",
      body: "After we've built or reviewed it, we host it, update it, back it up and improve it every month.",
      price: `From ${usd(PLANS.managed.monthlyUsd)} a month`,
      href: "/managed-systems",
      link: "About Managed Systems",
    },
  ];

  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <SiteNav />
      <main className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
        <p className="text-sm font-semibold text-teal-600 dark:text-teal-400">{v.title}</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{v.headline}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-400">{v.intro}</p>
        <Link href="/readiness-review"
          className="mt-7 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400">
          Book a Readiness Review <ArrowRight className="h-4 w-4" />
        </Link>

        <H2>What could be going wrong</H2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Examples of what we look for. They aren&apos;t findings about your firm.
        </p>
        <dl className="mt-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {v.situations.map(s => (
            <div key={s.tool} className="py-4 sm:flex sm:gap-6">
              <dt className="shrink-0 text-sm font-semibold sm:w-72">{s.tool}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:mt-0">{s.risk}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-14 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900 sm:p-8">
          <h2 className="text-xl font-semibold tracking-tight">{v.rule.title}</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{v.rule.body}</p>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
            Source:{" "}
            <a href={v.rule.sourceUrl} target="_blank" rel="noopener noreferrer"
              className="font-medium text-teal-700 underline dark:text-teal-400">
              {v.rule.sourceLabel}
            </a>
            . This is general information, not legal advice. Our work doesn&apos;t make your firm compliant, so ask your
            own adviser which rules apply to you.
          </p>
        </section>

        <H2>How we can help</H2>
        <div className="mt-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {options.map(o => (
            <div key={o.title} className="py-6 sm:flex sm:items-start sm:justify-between sm:gap-8">
              <div>
                <h3 className="text-base font-semibold">{o.title}</h3>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">{o.body}</p>
                <Link href={o.href} className="mt-2 inline-block text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400">
                  {o.link}
                </Link>
              </div>
              <p className="mt-3 text-sm font-semibold sm:mt-0 sm:w-48 sm:flex-none sm:text-right">{o.price}</p>
            </div>
          ))}
        </div>

        <p className="mt-8 text-sm text-slate-600 dark:text-slate-400">
          We also work with{" "}
          {VERTICALS.filter(o => o.slug !== v.slug).map((o, i) => (
            <span key={o.slug}>
              {i ? " and " : ""}
              <Link href={`/for/${o.slug}`} className="font-medium text-teal-700 underline dark:text-teal-400">{o.plural}</Link>
            </span>
          ))}
          .
        </p>
      </main>
    </div>
  );
}
