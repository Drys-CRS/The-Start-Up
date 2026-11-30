import Link from "next/link";
import { planName } from "@/lib/managed-plans";
import { portalConfigured } from "@/lib/portal";
import {
  REQUEST_STATUSES, REQUEST_TYPES, dueLabel, isLate, listRequests, needsReply, requestRef, type RequestWithDeal,
} from "@/lib/support";
import { Card, DealLink, Empty, NotConfigured, Pill, Table, Td, when } from "../ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support" };

function Reply({ r }: { r: RequestWithDeal }) {
  if (r.first_response_at) {
    return <Pill tone={isLate(r) ? "warn" : "good"}>{isLate(r) ? "Replied late" : "Replied"}</Pill>;
  }
  if (!r.response_due_at) return <Pill>No target</Pill>;
  return (
    <>
      <Pill tone={isLate(r) ? "warn" : "info"}>{isLate(r) ? "Overdue" : "Reply due"}</Pill>
      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{dueLabel(r.response_due_at)}</span>
    </>
  );
}

// Open requests, with the soonest reply time first.
export default async function AdminSupport({ searchParams }: { searchParams: { resolved?: string } }) {
  if (!portalConfigured()) return <NotConfigured />;

  const resolved = searchParams?.resolved === "1";
  const requests = await listRequests({ resolved });
  const waiting = requests.filter(needsReply);
  const overdue = waiting.filter(r => isLate(r)).length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {resolved ? "Resolved requests, newest first." : "Open requests, with the soonest reply time first."} Emails to
          support@ are in the Inbox. They have no reply target unless you open a request for them.
        </p>
        <Link
          href={resolved ? "/admin/support" : "/admin/support?resolved=1"}
          className="text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400"
        >
          {resolved ? "Open requests →" : "Resolved requests →"}
        </Link>
      </div>

      {!resolved && (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card label="Open" value={requests.length} />
          <Card label="Waiting for a reply" value={waiting.length} />
          <Card label="Overdue" value={overdue} tone={overdue ? "warn" : "good"} />
        </div>
      )}

      <div className="mt-4">
        {requests.length ? (
          <Table head={["Request", "Client", "Plan", "Type", "Status", "Reply", "Opened"]}>
            {requests.map(r => (
              <tr key={r.id}>
                <Td>
                  <Link href={`/admin/support/${r.id}`} className="font-medium text-teal-600 hover:underline dark:text-teal-400">
                    {requestRef(r)}
                  </Link>
                  <span className="block text-slate-900 dark:text-white">{r.subject}</span>
                </Td>
                <Td>
                  <span className="block">{r.company || r.requester_email}</span>
                  {r.refNo ? <DealLink refNo={r.refNo} /> : null}
                </Td>
                <Td>{r.tier ? planName(r.tier) : "Warranty"}</Td>
                <Td>{REQUEST_TYPES[r.type]}</Td>
                <Td><Pill>{REQUEST_STATUSES[r.status]}</Pill></Td>
                <Td className="whitespace-nowrap"><Reply r={r} /></Td>
                <Td className="whitespace-nowrap text-slate-500 dark:text-slate-400">{when(r.created_at)}</Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>{resolved ? "Nothing resolved yet." : "No open requests."}</Empty>
        )}
      </div>
    </>
  );
}
