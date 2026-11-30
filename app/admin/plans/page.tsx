import Link from "next/link";
import { hasPaymentProblem, isEarning, isLive, isPlanKey, planName } from "@/lib/managed-plans";
import { listPlans, portalConfigured } from "@/lib/portal";
import { PLANS, PLANS_ON_SALE } from "@/lib/pricing";
import { Card, DealLink, Empty, NotConfigured, Pill, Table, Td, day, money } from "../ui";
import ResyncButton from "./ResyncButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plans" };

// Every Managed Systems plan. Revenue adds up what each client is charged, not
// today's prices, because clients keep the price they signed up at.
export default async function AdminPlans() {
  if (!portalConfigured()) return <NotConfigured />;

  const plans = await listPlans();
  const live = plans.filter(isLive);
  const monthly = plans.filter(isEarning).reduce((sum, p) => sum + p.amount_cents, 0);
  const failing = plans.filter(hasPaymentProblem).length;
  const ending = live.filter(p => p.cancel_at_period_end).length;

  return (
    <>
      {!PLANS_ON_SALE && (
        <p className="mb-4 rounded-lg border border-amber-300 px-3 py-2 text-xs text-amber-700 dark:border-amber-800/60 dark:text-amber-400">
          Plans are switched off, so no one can buy one yet. The switch is PLANS_ON_SALE in lib/pricing.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Monthly revenue" value={money(monthly)} hint="Includes late payers" />
        <Card label="Live plans" value={live.length} />
        <Card label="Payment failing" value={failing} tone={failing ? "warn" : "default"} />
        <Card label="Set to end" value={ending} tone={ending ? "warn" : "default"} />
      </div>

      <div className="mt-6">
        {plans.length ? (
          <Table head={["Client", "Plan", "Charged", "Status", "Next payment", "Minimum term ends", "Came from", ""]}>
            {plans.map(p => {
              const list = isPlanKey(p.tier) ? PLANS[p.tier].monthlyUsd * 100 : null;
              return (
                <tr key={p.id}>
                  <Td>
                    <Link href={`/admin/plans/${p.id}`} className="block font-medium text-slate-900 hover:underline dark:text-white">
                      {p.company || p.email}
                    </Link>
                    {p.refNo ? <DealLink refNo={p.refNo} /> : null}
                  </Td>
                  <Td>{planName(p.tier)}</Td>
                  <Td className="whitespace-nowrap">
                    {money(p.amount_cents, p.currency)}
                    {list !== null && list !== p.amount_cents ? (
                      <span className="block text-xs text-slate-500 dark:text-slate-400">today&apos;s price is {money(list)}</span>
                    ) : null}
                  </Td>
                  <Td>
                    <Pill tone={hasPaymentProblem(p) ? "warn" : p.status === "active" ? "good" : "info"}>{p.status}</Pill>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {!isLive(p) ? "—" : p.cancel_at_period_end ? `Ends ${day(p.current_period_end)}` : day(p.current_period_end)}
                  </Td>
                  <Td className="whitespace-nowrap">{day(p.min_term_ends_at)}</Td>
                  <Td>{p.source === "existing" ? "Existing client" : p.source === "review" ? "Review" : "Build"}</Td>
                  <Td><ResyncButton subscriptionId={p.stripe_subscription_id} /></Td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <Empty>No plans yet.</Empty>
        )}
      </div>
    </>
  );
}
