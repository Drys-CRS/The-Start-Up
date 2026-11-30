import { NextRequest, NextResponse } from "next/server";
import { sendSupportAlert } from "@/lib/email";
import { claimUnansweredDue, releaseWarning, requestRef } from "@/lib/support";

export const runtime = "nodejs";

// One email to the team when a request is close to its reply time and nobody
// has answered it. It runs on weekdays around business hours, with an hour's
// slack for daylight saving (see vercel.json). It only ever emails: the plans don't include out-of-hours cover.
//
// Authenticated with CRON_SECRET, the same as the other scheduled jobs.

const WARN_AHEAD_MS = 90 * 60_000;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const due = await claimUnansweredDue(new Date(Date.now() + WARN_AHEAD_MS));
  const warned: string[] = [];
  const failed: string[] = [];
  for (const request of due) {
    const sent = await sendSupportAlert({ kind: "due", ref: request.refNo || "", company: request.company || "", request });
    if (sent) {
      warned.push(requestRef(request));
    } else {
      // Put it back, so the next run tries again.
      failed.push(requestRef(request));
      await releaseWarning(request.id);
    }
  }
  return NextResponse.json({ ok: true, warned, failed });
}
