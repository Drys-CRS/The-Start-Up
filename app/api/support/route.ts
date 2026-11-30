import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { findScopeLock, listDealsForEmail, logActivity } from "@/lib/db";
import { sendSupportAlert, sendSupportReceived } from "@/lib/email";
import { isLive, plansForDeal } from "@/lib/managed-plans";
import { PORTAL_COOKIE, readSession } from "@/lib/portal-auth";
import { rateLimit } from "@/lib/rate-limit";
import { PLAN_REQUEST_TYPES, createRequest, requestRef, type RequestType, type SupportRequest } from "@/lib/support";

export const runtime = "nodejs";

// A support request from the customer portal: anything for a client on a plan,
// or a fault in what we delivered for a build still under warranty.
//
// The reply time starts here, when the request is saved, and the client is told
// the time we will reply by. Nothing is confirmed until it is saved.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "support", 10, 60_000);
  if (limited) return limited;

  const email = readSession(req.cookies.get(PORTAL_COOKIE)?.value);
  if (!email) {
    return NextResponse.json({ error: "Your session has ended. Request a new sign-in link." }, { status: 401 });
  }

  const b = await req.json().catch(() => ({}));
  const subject = typeof b.subject === "string" ? b.subject.trim().replace(/\s+/g, " ").slice(0, 120) : "";
  const body = typeof b.body === "string" ? b.body.trim().slice(0, 4000) : "";
  if (!subject || !body) {
    return NextResponse.json({ error: "Add a short title and tell us what you need." }, { status: 400 });
  }

  const deal = (await listDealsForEmail(email)).find(d => d.ref_no === b.ref);
  if (!deal) return NextResponse.json({ error: "We could not find that project." }, { status: 404 });

  let request: SupportRequest;
  let company = deal.company || "";
  try {
    const plan = (await plansForDeal(deal.id)).find(isLive) || null;
    let type: RequestType = "defect";
    if (plan) {
      if (!PLAN_REQUEST_TYPES.includes(b.type)) {
        return NextResponse.json({ error: "Choose what kind of request this is." }, { status: 400 });
      }
      type = b.type;
    } else {
      const row = await findScopeLock({ refNo: deal.ref_no });
      const warranty = row?.warranty_ends_at ? Date.parse(row.warranty_ends_at) : 0;
      if (warranty < Date.now()) {
        return NextResponse.json({ error: "This project has no active plan or warranty." }, { status: 403 });
      }
    }
    request = await createRequest({ scopeLockId: deal.id, plan, email, openedBy: "customer", type, subject, body });
  } catch (e) {
    console.error("[support] could not save the request:", e);
    return NextResponse.json(
      { error: "We could not save your request. Try again, or email support@tsu.agency." },
      { status: 502 },
    );
  }

  waitUntil(
    Promise.allSettled([
      logActivity({
        kind: "support",
        scopeLockId: deal.id,
        actor: "customer",
        body: `Opened ${requestRef(request)}: ${subject}`,
        data: { request: request.id, type: request.type, due: request.response_due_at },
      }),
      sendSupportReceived({ to: email, ref: deal.ref_no, request }),
      sendSupportAlert({ kind: "new", ref: deal.ref_no, company, request }),
    ]),
  );

  return NextResponse.json({ ok: true, number: requestRef(request), dueAt: request.response_due_at });
}
