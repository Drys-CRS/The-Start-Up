import Link from "next/link";
import { notFound } from "next/navigation";
import { hasPaymentProblem, isLive, planName } from "@/lib/managed-plans";
import { listPlans, portalConfigured } from "@/lib/portal";
import { CHECKLIST } from "@/lib/security-checklist";
import {
  PLAN_REQUEST_TYPES, REQUEST_STATUSES, REQUEST_TYPES, TIME_CATEGORIES, businessToday, checksForPlan, currentMonth,
  hoursLabel, improvementsIncluded, improvementsUsed, isLate, isMonth, requestRef, requestsForDeal, timeForDeal,
} from "@/lib/support";
import { Card, DealLink, Empty, NotConfigured, Pill, Section, Table, Td, day, money } from "../../ui";
import { ChecklistForm, OpenRequestForm, TimeForm } from "../../support/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plan" };

const options = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

// Everything about one client's plan: hours, requests and security checks.
export default async function AdminPlan({ params, searchParams }: {
  params: { id: string };
  searchParams: { month?: string };
}) {
  if (!portalConfigured()) return <NotConfigured />;
  const plan = (await listPlans()).find(p => p.id === params.id);
  if (!plan) notFound();

  const thisMonth = currentMonth();
  const period = isMonth(searchParams?.month) && searchParams.month <= thisMonth ? searchParams.month : thisMonth;

  const [used, requests, allTime, checks] = await Promise.all([
    improvementsUsed(plan.id),
    requestsForDeal(plan.scope_lock_id),
    timeForDeal(plan.scope_lock_id),
    checksForPlan(plan.id),
  ]);
  const time = allTime.filter(t => t.managed_plan_id === plan.id);
  const minutes = time.filter(t => t.work_date.startsWith(thisMonth)).reduce((sum, t) => sum + t.minutes, 0);
  const mine = requests.filter(r => r.managed_plan_id === plan.id);
  const check = checks.find(c => c.period === period);
  const included = improvementsIncluded(plan);

  return (
    <>
      <Link href="/admin/plans" className="text-xs font-semibold text-slate-500 hover:text-teal-600 dark:text-slate-400">
        ← All plans
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{plan.company || plan.email}</h1>
        <Pill tone={hasPaymentProblem(plan) ? "warn" : plan.status === "active" ? "good" : "info"}>
          {plan.cancel_at_period_end ? "ending" : plan.status}
        </Pill>
      </div>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {planName(plan.tier)}, {money(plan.amount_cents, plan.currency)} a month · started {day(plan.started_at)} ·{" "}
        {plan.refNo ? <DealLink refNo={plan.refNo} /> : null}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Hours this month" value={hoursLabel(minutes)} />
        <Card
          label="Earned per hour this month"
          value={minutes ? money(Math.round(plan.amount_cents / (minutes / 60))) : "—"}
          hint="Monthly price divided by hours"
        />
        <Card label="Improvements this month" value={`${used} of ${included}`} tone={used > included ? "warn" : "default"} />
        <Card label="Open requests" value={mine.filter(r => r.status !== "resolved").length} />
      </div>

      <Section
        title={`Security check: ${period}`}
        action={
          <form className="flex items-center gap-2">
            <input
              type="month" name="month" defaultValue={period} max={thisMonth} aria-label="Month"
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-800"
            />
            <button className="text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400">Show</button>
          </form>
        }
      >
        {check?.completed_at ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
              Finished {day(check.completed_at)} by {check.completed_by}. The client can see it, without the notes.
            </p>
            <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              {check.items.map(i => (
                <li key={i.key}>
                  <Pill tone={i.done ? "good" : "warn"}>{i.done ? "Done" : "Not done"}</Pill>{" "}
                  {i.label}
                  {i.note ? <span className="text-slate-500 dark:text-slate-400"> ({i.note})</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : isLive(plan) || check ? (
          <ChecklistForm key={period} planId={plan.id} period={period} saved={check?.items || []} />
        ) : (
          <Empty>No check was recorded for this month.</Empty>
        )}
        {checks.length ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {checks
              .map(c => `${c.period}: ${c.completed_at ? `${c.items.filter(i => i.done).length} of ${c.items.length || CHECKLIST.length} done` : "draft"}`)
              .join(" · ")}
          </p>
        ) : null}
      </Section>

      <Section title="Requests">
        {mine.length ? (
          <Table head={["Request", "Type", "Status", "Reply", "Opened"]}>
            {mine.map(r => (
              <tr key={r.id}>
                <Td>
                  <Link href={`/admin/support/${r.id}`} className="font-medium text-teal-600 hover:underline dark:text-teal-400">
                    {requestRef(r)}
                  </Link>{" "}
                  {r.subject}
                </Td>
                <Td>{REQUEST_TYPES[r.type]}</Td>
                <Td><Pill>{REQUEST_STATUSES[r.status]}</Pill></Td>
                <Td>
                  <Pill tone={isLate(r) ? "warn" : r.first_response_at ? "good" : "info"}>
                    {isLate(r) ? "Late" : r.first_response_at ? "On time" : "Waiting"}
                  </Pill>
                </Td>
                <Td>{day(r.created_at)}</Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No requests yet.</Empty>
        )}
        {isLive(plan) && plan.refNo ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-semibold text-teal-600 dark:text-teal-400">
              Open a request for this client
            </summary>
            <div className="mt-2">
              <OpenRequestForm refNo={plan.refNo} types={PLAN_REQUEST_TYPES.map(value => ({ value, label: REQUEST_TYPES[value] }))} />
            </div>
          </details>
        ) : null}
      </Section>

      <Section title="Time">
        {plan.refNo && isLive(plan) ? (
          <TimeForm refNo={plan.refNo} categories={options(TIME_CATEGORIES)} defaultCategory="support" today={businessToday()} />
        ) : null}
        {time.length ? (
          <div className="mt-3">
            <Table head={["Date", "Time", "Category", "Note", "By"]}>
              {time.map(t => (
                <tr key={t.id}>
                  <Td className="whitespace-nowrap">{t.work_date}</Td>
                  <Td>{hoursLabel(t.minutes)}</Td>
                  <Td>{TIME_CATEGORIES[t.category]}</Td>
                  <Td>{t.note}</Td>
                  <Td className="text-slate-500 dark:text-slate-400">{t.admin_email}</Td>
                </tr>
              ))}
            </Table>
          </div>
        ) : null}
      </Section>
    </>
  );
}
