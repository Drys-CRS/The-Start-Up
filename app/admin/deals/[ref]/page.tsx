import Link from "next/link";
import { notFound } from "next/navigation";
import { getDeal, portalConfigured } from "@/lib/portal";
import DealActions from "./DealActions";
import { mondayBoardUrl, tierName } from "@/lib/links";
import { SCOPE_BOARD_ID } from "@/lib/monday";
import { isLive, planName, plansForDeal } from "@/lib/managed-plans";
import { PLANS_ON_SALE } from "@/lib/pricing";
import { isDelivered } from "@/lib/status";
import { REQUEST_STATUSES, TIME_CATEGORIES, businessToday, hoursLabel, requestRef, requestsForDeal, timeForDeal } from "@/lib/support";
import { TimeForm } from "../../support/forms";
import {
  Empty, NotConfigured, Pill, Section, Table, Td,
  day, money, stageTone, statusTone, usd, when,
} from "../../ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { ref: string } }) {
  return { title: `Deal ${decodeURIComponent(params.ref)}` };
}

const ANSWERS: { label: string; key: "goal" | "bottleneck" | "workflow" | "musthaves" | "integrations" }[] = [
  { label: "Primary goal", key: "goal" },
  { label: "Current bottleneck", key: "bottleneck" },
  { label: "Core workflow", key: "workflow" },
  { label: "Must-have features", key: "musthaves" },
  { label: "Integrations", key: "integrations" },
];

// A review's answers are stored in the same columns. See app/api/review.
const REVIEW_ANSWERS: typeof ANSWERS = [
  { label: "What the tool does", key: "goal" },
  { label: "What worries them", key: "bottleneck" },
  { label: "Data and users", key: "workflow" },
  { label: "Built with, and where", key: "integrations" },
];

export default async function AdminDeal({ params }: { params: { ref: string } }) {
  if (!portalConfigured()) return <NotConfigured />;

  const refNo = decodeURIComponent(params.ref);
  const detail = await getDeal(refNo);
  if (!detail) notFound();

  const { deal, timeline, emails, payments } = detail;
  const [plans, requests, time] = await Promise.all([
    plansForDeal(deal.id),
    requestsForDeal(deal.id),
    timeForDeal(deal.id),
  ]);
  const livePlan = plans.find(isLive);
  const isReview = deal.kind === "review";
  const paidCents = payments.reduce((sum, p) => sum + (p.amount_cents || 0), 0);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {deal.company || deal.email}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {deal.ref_no} · submitted {day(deal.created_at)}
            {deal.contact ? ` · ${deal.contact}` : ""} · {deal.email}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={stageTone(deal.stage)}>{deal.stage}</Pill>
          {deal.unsubscribed_at ? <Pill tone="warn">Unsubscribed</Pill> : null}
          {deal.monday_item_id ? (
            <Link href={mondayBoardUrl(SCOPE_BOARD_ID)} className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline">
              Open in Monday →
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
        <Fact label="Tier" value={tierName(deal.tier)} />
        {isReview ? <Fact label="Type of firm" value={deal.vertical} /> : <Fact label="Signed" value={deal.signed_at ? `${day(deal.signed_at)}${deal.signature_name ? ` by ${deal.signature_name}` : ""}` : "Not signed"} />}
        <Fact label="Paid to date" value={payments.length ? money(paidCents) : "—"} />
        <Fact label="Agreed total" value={usd(deal.amount_usd)} />
        {!isReview && (
          <Fact
            label="Plan in the agreement"
            value={deal.plan_tier ? `${planName(deal.plan_tier)}${deal.plan_price_usd ? `, ${usd(deal.plan_price_usd)} a month` : ", not signed yet"}` : "None"}
          />
        )}
        {deal.warranty_ends_at ? <Fact label="Warranty ends" value={day(deal.warranty_ends_at)} /> : null}
      </div>

      <DealActions refNo={deal.ref_no} kind={deal.kind} stage={deal.stage} email={deal.email}
        canOfferPlan={PLANS_ON_SALE && !livePlan && isDelivered(deal.stage)} />

      {plans.length ? (
        <Section title="Plan">
          <Table head={["Plan", "Charged", "Status", "Started", "Paid up to", "Minimum term ends"]}>
            {plans.map(p => (
              <tr key={p.id}>
                <Td>
                  <Link href={`/admin/plans/${p.id}`} className="font-medium text-teal-600 hover:underline dark:text-teal-400">
                    {planName(p.tier)}
                  </Link>
                </Td>
                <Td>{money(p.amount_cents, p.currency)} a month</Td>
                <Td><Pill tone={p.status === "active" ? "good" : isLive(p) ? "warn" : "info"}>{p.cancel_at_period_end ? "ending" : p.status}</Pill></Td>
                <Td>{day(p.started_at)}</Td>
                <Td>{day(p.current_period_end)}</Td>
                <Td>{day(p.min_term_ends_at)}</Td>
              </tr>
            ))}
          </Table>
        </Section>
      ) : null}

      {requests.length ? (
        <Section title="Support requests">
          <Table head={["Request", "Status", "Opened"]}>
            {requests.map(r => (
              <tr key={r.id}>
                <Td>
                  <Link href={`/admin/support/${r.id}`} className="font-medium text-teal-600 hover:underline dark:text-teal-400">
                    {requestRef(r)}
                  </Link>{" "}
                  {r.subject}
                </Td>
                <Td><Pill>{REQUEST_STATUSES[r.status]}</Pill></Td>
                <Td>{day(r.created_at)}</Td>
              </tr>
            ))}
          </Table>
        </Section>
      ) : null}

      <Section title={`Time: ${hoursLabel(time.reduce((sum, t) => sum + t.minutes, 0))}`}>
        <TimeForm
          refNo={deal.ref_no}
          categories={Object.entries(TIME_CATEGORIES).map(([value, label]) => ({ value, label }))}
          defaultCategory={livePlan ? "support" : isReview ? "review" : "build"}
          today={businessToday()}
        />
        {time.length ? (
          <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
            {time.slice(0, 20).map(t => (
              <li key={t.id}>
                {t.work_date}: {hoursLabel(t.minutes)}, {TIME_CATEGORIES[t.category]}
                {t.managed_plan_id ? " (plan)" : ""}
                {t.note ? `. ${t.note}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
      </Section>

      <Section title="Their answers">
        <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          {(isReview ? REVIEW_ANSWERS : ANSWERS).map(a => (
            <div key={a.key}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{a.label}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {deal[a.key] || "—"}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Process">
        {timeline.length ? (
          <ol className="relative space-y-3 border-l border-slate-200 dark:border-slate-700 pl-5">
            {timeline.map(t => (
              <li key={t.id} className="relative">
                <span className="absolute -left-[23px] top-1.5 h-2 w-2 rounded-full bg-teal-500" />
                <p className="text-sm text-slate-800 dark:text-slate-200">{t.body}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {when(t.created_at)} · {t.kind}
                  {t.actor ? ` · ${t.actor}` : ""}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>No timeline entries. Events recorded from now on will appear here.</Empty>
        )}
      </Section>

      <Section title="Email">
        {emails.length ? (
          <Table head={["When", "Direction", "Subject", "To / From", "Type", "Status"]}>
            {emails.map(e => (
              <tr key={e.id}>
                <Td className="whitespace-nowrap text-slate-500 dark:text-slate-400">{when(e.sent_at || e.created_at)}</Td>
                <Td><Pill tone={e.direction === "inbound" ? "good" : "info"}>{e.direction === "inbound" ? "In" : "Out"}</Pill></Td>
                <Td className="text-slate-900 dark:text-white">{e.subject}</Td>
                <Td>{e.direction === "inbound" ? e.from_address : (e.to_addresses || []).join(", ")}</Td>
                <Td className="text-slate-500 dark:text-slate-400">{e.template}</Td>
                <Td><Pill tone={statusTone(e.status)}>{e.status}</Pill></Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No email logged against this deal yet.</Empty>
        )}
      </Section>

      <Section title="Payments">
        {payments.length ? (
          <Table head={["When", "Type", "Amount", "Status", "Stripe reference"]}>
            {payments.map(p => (
              <tr key={p.id}>
                <Td className="whitespace-nowrap text-slate-500 dark:text-slate-400">{when(p.created_at)}</Td>
                <Td><Pill>{p.kind}</Pill></Td>
                <Td className="whitespace-nowrap font-medium text-slate-900 dark:text-white">{money(p.amount_cents, p.currency || "usd")}</Td>
                <Td>{p.status}</Td>
                <Td className="font-mono text-xs text-slate-500 dark:text-slate-400">{p.stripe_session_id || p.stripe_invoice_id}</Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No payments recorded against this deal.</Empty>
        )}
      </Section>

      <p className="mt-8 text-xs text-slate-500 dark:text-slate-400">
        {deal.start_date ? `Target start ${day(deal.start_date)} · ` : ""}reminder state: {deal.followups || "none"}
      </p>
    </>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-sm text-slate-900 dark:text-white">{value || "—"}</p>
    </div>
  );
}
