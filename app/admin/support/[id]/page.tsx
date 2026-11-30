import Link from "next/link";
import { notFound } from "next/navigation";
import { planName } from "@/lib/managed-plans";
import { portalConfigured } from "@/lib/portal";
import {
  REQUEST_STATUSES, REQUEST_TYPES, TIME_CATEGORIES, businessToday, dueLabel, getRequest, hoursLabel,
  improvementsIncluded, improvementsUsed, isLate, requestRef, timeForDeal,
} from "@/lib/support";
import { DealLink, NotConfigured, Pill, Section, when } from "../../ui";
import { RequestActions, TimeForm } from "../forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support request" };

const options = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

export default async function AdminRequest({ params }: { params: { id: string } }) {
  if (!portalConfigured()) return <NotConfigured />;
  const request = UUID.test(params.id) ? await getRequest(params.id) : null;
  if (!request) notFound();

  const [time, used] = await Promise.all([
    timeForDeal(request.scope_lock_id),
    request.managed_plan_id ? improvementsUsed(request.managed_plan_id) : Promise.resolve(0),
  ]);
  const minutes = time.filter(t => t.support_request_id === request.id).reduce((sum, t) => sum + t.minutes, 0);

  return (
    <>
      <Link href="/admin/support" className="text-xs font-semibold text-slate-500 hover:text-teal-600 dark:text-slate-400">
        ← All requests
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{request.subject}</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {requestRef(request)} · {REQUEST_TYPES[request.type]} · {request.company || request.requester_email} ·{" "}
        {request.refNo ? <DealLink refNo={request.refNo} /> : null}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Pill>{REQUEST_STATUSES[request.status]}</Pill>
        <Pill>{request.tier ? planName(request.tier) : "Warranty"}</Pill>
        {request.first_response_at ? (
          <Pill tone={isLate(request) ? "warn" : "good"}>
            {isLate(request) ? "Replied late" : "Replied"} {when(request.first_response_at)}
          </Pill>
        ) : request.response_due_at ? (
          <Pill tone={isLate(request) ? "warn" : "info"}>
            {isLate(request) ? "Reply overdue since" : "Reply due"} {dueLabel(request.response_due_at)}
          </Pill>
        ) : null}
        {request.improvement_month ? <Pill tone="good">Improvement, {request.improvement_month}</Pill> : null}
      </div>

      <Section title={`From ${request.requester_email}, ${when(request.created_at)}`}>
        <p className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          {request.body}
        </p>
        {request.opened_by === "admin" && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Opened by us for the client.</p>
        )}
      </Section>

      <Section title="Reply and status">
        {request.tier && (
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            This client has used {used} of {improvementsIncluded({ tier: request.tier })} improvements this month.
          </p>
        )}
        <RequestActions
          key={`${request.status}-${request.improvement_month}`}
          id={request.id}
          status={request.status}
          statuses={options(REQUEST_STATUSES)}
          answered={!!request.first_response_at}
          onPlan={!!request.managed_plan_id}
          counted={!!request.improvement_month}
        />
      </Section>

      {request.refNo ? (
        <Section title={`Time on this request: ${hoursLabel(minutes)}`}>
          <TimeForm
            refNo={request.refNo}
            requestId={request.id}
            categories={options(TIME_CATEGORIES)}
            defaultCategory={request.improvement_month ? "improvement" : "support"}
            today={businessToday()}
          />
        </Section>
      ) : null}
    </>
  );
}
