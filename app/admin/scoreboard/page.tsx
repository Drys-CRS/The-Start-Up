import { planName } from "@/lib/managed-plans";
import { getScoreboard, portalConfigured } from "@/lib/portal";
import { businessToday, hoursLabel } from "@/lib/support";
import { Card, DealLink, Empty, NotConfigured, Section, Table, Td, money } from "../ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Scoreboard" };

const isDate = (v?: string): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

// The four numbers that decide the 30-day test.
//
// Counted from payments, plans and logged hours. Never from stages: anyone can
// change a stage by hand, and changes made on Monday don't always reach us.
export default async function Scoreboard({ searchParams }: { searchParams: { from?: string } }) {
  if (!portalConfigured()) return <NotConfigured />;

  const today = businessToday();
  const monthAgo = new Date(Date.parse(today) - 29 * 86_400_000).toISOString().slice(0, 10);
  const from = isDate(searchParams?.from) && searchParams.from <= today ? searchParams.from : monthAgo;
  const s = await getScoreboard(from);

  const averageMinutes = s.clients.length ? s.planMinutes / s.clients.length : 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          The 30-day test, from {from} to today. Set the date to the day the test starts.
        </p>
        <form className="flex items-center gap-2">
          <input
            type="date" name="from" defaultValue={from} max={today} aria-label="Start date"
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800"
          />
          <button className="text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400">Show</button>
        </form>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Existing clients on a paid plan" value={s.existingOnPlan} hint={`${s.deliveredBuilds} delivered builds in total`} />
        <Card label="Reviews sold" value={s.reviewsSold} />
        <Card label="Reviews that led to a plan" value={s.reviewsConverted} hint={`of the ${s.reviewsSold} sold`} />
        <Card
          label="Hours per client on a plan"
          value={s.clients.length ? hoursLabel(Math.round(averageMinutes)) : "—"}
          hint={`${s.days} days, ${s.clients.length} ${s.clients.length === 1 ? "client" : "clients"}`}
        />
      </div>

      <Section title="Hours by client">
        {s.clients.length ? (
          <Table head={["Client", "Plan", "Monthly price", "Hours", "Hours per 30 days", "Earned per hour"]}>
            {s.clients.map(c => {
              const per30 = (c.minutes / c.days) * 30;
              return (
                <tr key={c.planId}>
                  <Td>
                    <span className="block font-medium text-slate-900 dark:text-white">{c.company}</span>
                    {c.refNo ? <DealLink refNo={c.refNo} /> : null}
                  </Td>
                  <Td>{planName(c.tier)}</Td>
                  <Td>{money(c.amountCents)}</Td>
                  <Td>{hoursLabel(c.minutes)}</Td>
                  <Td>{c.days >= 7 ? hoursLabel(Math.round(per30)) : `Too early: ${c.days} ${c.days === 1 ? "day" : "days"}`}</Td>
                  <Td>{c.days >= 7 && per30 ? money(Math.round(c.amountCents / (per30 / 60))) : "—"}</Td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <Empty>No clients have paid for a plan yet.</Empty>
        )}
      </Section>

      <Section title="Hours by review">
        {s.reviews.length ? (
          <Table head={["Client", "Paid", "Review hours", "Earned per hour", "Led to a plan"]}>
            {s.reviews.map(r => (
              <tr key={r.dealId}>
                <Td>
                  <span className="block font-medium text-slate-900 dark:text-white">{r.company}</span>
                  {r.refNo ? <DealLink refNo={r.refNo} /> : null}
                </Td>
                <Td>{money(r.amountCents)}</Td>
                <Td>{hoursLabel(r.minutes)}</Td>
                <Td>{r.minutes ? money(Math.round(r.amountCents / (r.minutes / 60))) : "—"}</Td>
                <Td>{r.converted ? "Yes" : "No"}</Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No reviews sold in this period.</Empty>
        )}
      </Section>

      <p className="mt-6 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        A plan counts once a payment has been received. Refunds made in Stripe aren&apos;t taken off, so check there
        before deciding. Your own test purchases count too. Pitches aren&apos;t tracked here, so compare reviews sold
        with your own list. Earned per hour is before hosting and other costs.
      </p>
    </>
  );
}
