import { Resend } from "resend";
import { isReviewStage, stageMeta } from "./status";
import { BUSINESS_HOURS, PLANS, PLAN_MIN_MONTHS, priceFor, usd } from "./pricing";
import { statusUrl, tierKey } from "./links";
import { SITE_URL } from "./site";
import { COMPANY, DIVISION_OF } from "./company";
import { findScopeLock, logEmail } from "./db";
import { REQUEST_TYPES, dueLabel, requestRef, type SupportRequest } from "./support";

// Resend is optional: if RESEND_API_KEY is unset (local/dev), every send is a
// silent no-op so email is never a hard dependency of the sign/payment path.
// RESEND_FROM and TEAM_NOTIFY_EMAIL are the canonical names; NOTIFY_FROM_EMAIL and
// NOTIFY_EMAIL are accepted as aliases because some environments already use them.
const KEY = process.env.RESEND_API_KEY || "";
const FROM = process.env.RESEND_FROM || process.env.NOTIFY_FROM_EMAIL || "The Startup <onboarding@resend.dev>";
const TEAM_TO = process.env.TEAM_NOTIFY_EMAIL || process.env.NOTIFY_EMAIL || "";

const resend = KEY ? new Resend(KEY) : null;

const TEAL = "#14b8a6";
const DARK = "#0f172a";
const MID = "#475569";
const LIGHT = "#94a3b8";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ── Layout ────────────────────────────────────────────────────────────────────
//
// Same structure as the CRS partner portal's email layout: a slate page, the
// logo as a rounded tile, a letter-spaced brand label, one white card, a small
// footer. Our palette and our mark.
//
// Nested tables with inline styles, because that is what email clients render.
// Outlook on Windows ignores most modern CSS, so there is no flexbox, no CSS
// variables, no classes, and every colour is a literal.

const PAGE_BG = "#f1f5f9";
const CARD_BORDER = "#e2e8f0";
const FAINT = "#cbd5e1";

/** Absolute, because an email is read somewhere that is not our origin. */
const logoUrl = () => `${SITE_URL}/logo-icon.png`;

function shell(body: string, footer = ""): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${COMPANY.brand}</title>
</head>
<body style="margin:0;padding:0;background-color:${PAGE_BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${PAGE_BG}">
    <tr>
      <td align="center" style="padding:40px 16px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">

          <!-- The icon has a dark background baked into it, so the rounded
               corner is what makes it read as a tile rather than a block. -->
          <tr>
            <td align="center" style="padding-bottom:10px">
              <img src="${logoUrl()}" alt="${COMPANY.brand}" width="56" height="56"
                style="display:block;width:56px;height:56px;border-radius:14px;border:0" />
            </td>
          </tr>

          <tr>
            <td align="center" style="padding-bottom:24px">
              <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${MID};text-align:center">
                ${COMPANY.brand}
              </span>
            </td>
          </tr>

          <tr>
            <td style="background-color:#ffffff;border:1px solid ${CARD_BORDER};border-radius:16px;padding:32px 28px">
              ${body}
            </td>
          </tr>

          <tr>
            <td align="center" style="padding-top:20px">
              ${footer ? `<p style="margin:0 0 6px;font-size:11px;line-height:1.6;color:${LIGHT};text-align:center">${footer}</p>` : ""}
              <p style="margin:0;font-size:11px;line-height:1.6;color:${FAINT};text-align:center">
                &copy; ${year} ${COMPANY.legalName}. ${COMPANY.brand} is ${DIVISION_OF}.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const eyebrow = (text: string) =>
  `<p style="margin:0 0 6px;font-size:11px;font-weight:700;color:${TEAL};text-transform:uppercase;letter-spacing:0.12em">${escapeHtml(text)}</p>`;

const heading = (text: string) =>
  `<h1 style="margin:0 0 14px;font-size:21px;font-weight:700;line-height:1.3;color:${DARK}">${escapeHtml(text)}</h1>`;

const paragraph = (text: string) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:${MID}">${escapeHtml(text)}</p>`;

// A table, not a styled anchor: Outlook will not give an <a> padding, so a
// bare anchor collapses to underlined text with no button around it.
const button = (label: string, url: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0">
    <tr>
      <td align="center" style="border-radius:10px;background-color:${TEAL}">
        <a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">${escapeHtml(label)} &rarr;</a>
      </td>
    </tr>
  </table>`;

// ── Send + log ───────────────────────────────────────────────────────────────

type SendPayload = {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
  // Logged alongside the message so the admin portal can group and thread it.
  template?: string;
  ref?: string | null;
  leadId?: string | null;
};

// Resend reports API failures in its result rather than throwing, so both paths are
// checked. Never throws; returns true only when Resend accepted the email.
//
// Every attempt is written to the email log, successes and failures alike: a
// confirmation email that never sent is exactly what the portal needs to surface.
async function send(payload: SendPayload): Promise<boolean> {
  const { template, ref, leadId, ...email } = payload;
  if (!resend || !payload.to) return false;

  let providerId: string | null = null;
  let errorText: string | null = null;
  try {
    const { data, error } = await resend.emails.send({ from: FROM, ...email });
    if (error) {
      console.error("Resend rejected email", email.subject, error);
      errorText = JSON.stringify(error);
    } else {
      providerId = data?.id || null;
    }
  } catch (e) {
    console.error("Email send failed", email.subject, e);
    errorText = String(e);
  }

  await logOutbound({ email, template, ref, leadId, providerId, errorText });
  return !errorText;
}

async function logOutbound(o: {
  email: { to: string; subject: string; html: string };
  template?: string;
  ref?: string | null;
  leadId?: string | null;
  providerId: string | null;
  errorText: string | null;
}): Promise<void> {
  try {
    // The ref is the identifier every customer-facing email already carries, so the
    // log can attach itself to the right deal without callers passing ids around.
    let scopeLockId: string | null = null;
    if (o.ref) {
      const deal = await findScopeLock({ refNo: o.ref });
      scopeLockId = deal?.id || null;
    }
    await logEmail({
      direction: "outbound",
      provider: "resend",
      providerId: o.providerId,
      fromAddress: FROM,
      to: [o.email.to],
      subject: o.email.subject,
      template: o.template || null,
      bodyHtml: o.email.html,
      status: o.errorText ? "failed" : "sent",
      scopeLockId,
      leadId: o.leadId || null,
      raw: o.errorText ? { error: o.errorText } : null,
    });
  } catch {
    // logging must never affect delivery
  }
}

// ── Customer: portal sign-in link ────────────────────────────────────────────

/**
 * The one-time link that signs someone into their portal.
 *
 * The href goes to a page with a button on it, not straight to the exchange.
 * Mail security products follow links in incoming mail to check them, and a
 * single-use token spent by a scanner is one the customer never gets to use.
 */
export async function sendPortalLink(opts: {
  to: string;
  token: string;
  projects: number;
}): Promise<boolean> {
  const html = portalLinkHtml(opts);

  return send({
    to: opts.to,
    subject: "Your sign-in link",
    html,
    replyTo: TEAM_TO || undefined,
    template: "portal_sign_in",
  });
}

export function portalLinkHtml(opts: { to: string; token: string; projects: number }): string {
  const link = `${SITE_URL}/status/enter?t=${encodeURIComponent(opts.token)}`;
  const what =
    opts.projects > 1
      ? `You have ${opts.projects} projects with us, and the portal shows all of them.`
      : "It shows where your project is, what is next, and anything you have sent us.";

  const body =
    eyebrow("Sign in") +
    heading("Your link to the portal") +
    paragraph(`${what} The link below works once and expires in an hour.`) +
    button("Open my portal", link) +
    `<p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:${LIGHT};">` +
    `Signing in as ${escapeHtml(opts.to)}. If you did not ask for this, ignore it: nothing happens until the link is opened, ` +
    `and it stops working after an hour.</p>` +
    `<p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:${LIGHT};">Button not working? Paste this into your browser: ` +
    `<a href="${escapeHtml(link)}" style="color:${TEAL};">${escapeHtml(link)}</a></p>`;

  return shell(body);
}

/** The same one-time link, for the admin portal. */
export async function sendAdminLink(opts: { to: string; token: string }): Promise<boolean> {
  return send({
    to: opts.to,
    subject: "Your admin sign-in link",
    html: adminLinkHtml(opts),
    template: "admin_sign_in",
  });
}

export function adminLinkHtml(opts: { to: string; token: string }): string {
  const link = `${SITE_URL}/admin/enter?t=${encodeURIComponent(opts.token)}`;
  const body =
    eyebrow("Admin sign-in") +
    heading("Your link to the admin portal") +
    paragraph("Works once, expires in an hour, and signs you in for twelve hours.") +
    button("Open the admin portal", link) +
    `<p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:${LIGHT};">` +
    `If you did not ask for this, someone has your address and is trying to reach the admin portal. ` +
    `The link alone does not let them in: it only works from this mailbox.</p>` +
    `<p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:${LIGHT};">Button not working? Paste this into your browser: ` +
    `<a href="${escapeHtml(link)}" style="color:${TEAL};">${escapeHtml(link)}</a></p>`;

  return shell(body);
}

// ── Customer: status updates ─────────────────────────────────────────────────

// Send a status-change email to the customer. Never throws — email failure must
// not fail the webhook/sign response. Returns true if an email was actually sent.
export async function sendStatusEmail(opts: {
  to?: string | null;
  stageLabel: string;
  ref?: string;
}): Promise<boolean> {
  const { to, stageLabel } = opts;
  const ref = opts.ref || "";
  if (!to || !stageLabel) return false;

  return send({
    to,
    subject: `Your ${isReviewStage(stageLabel) ? "review" : "build"} update: ${stageMeta(stageLabel).title}`,
    html: statusHtml({ stageLabel, ref }),
    template: `status:${stageLabel}`,
    ref,
  });
}

export function statusHtml(opts: { stageLabel: string; ref?: string }): string {
  const { stageLabel } = opts;
  const ref = opts.ref || "";
  const m = stageMeta(stageLabel);
  const body =
    eyebrow("Status update") +
    heading(m.title) +
    paragraph(m.description) +
    `<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:14px 16px;margin:0 0 20px;">
      <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#0f766e;">WHAT'S NEXT</p>
      <p style="margin:0;font-size:13px;line-height:1.5;color:${MID};">${escapeHtml(m.next)}</p>
    </div>` +
    button(isReviewStage(stageLabel) ? "Track your review" : "Track your build status", statusUrl(ref)) +
    (ref ? `<p style="margin:18px 0 0;font-size:12px;color:${LIGHT};">Reference: ${escapeHtml(ref)}</p>` : "");

  return shell(body);
}

// ── Customer: Build Plan confirmation ────────────────────────────────────────

// Sent the moment a Build Plan is submitted and carries the signing link, so the
// deal survives the customer closing the tab.
export async function sendBuildPlanConfirmation(opts: {
  to: string;
  company: string;
  ref: string;
  signUrl: string;
  tierLabel?: string;
}): Promise<boolean> {
  const forCompany = opts.company ? ` for ${opts.company}` : "";
  const body =
    eyebrow("Build Plan received") +
    heading("Your Build Plan is in") +
    paragraph(`Thanks, we've received your Build Plan${forCompany}. Your reference number is ${opts.ref}.`) +
    paragraph(
      // The Advanced engagement cannot start from a signature alone: we need
      // the call and the access review before anyone commits to a date.
      tierKey(opts.tierLabel || "") === "advanced"
        ? "We will email you within one business day to book your scoping call. Review and sign the agreement whenever suits you, and the 50% deposit confirms the work once we have agreed scope on that call."
        : "Next, review and sign your agreement, then pay the 10% deposit to confirm your start date. Signing takes about a minute.",
    ) +
    button("Review and sign", opts.signUrl) +
    `<p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:${LIGHT};">Check progress anytime on <a href="${escapeHtml(statusUrl(opts.ref))}" style="color:${TEAL};">your status page</a> using this reference and your email.</p>`;

  return send({
    to: opts.to,
    subject: "Your Build Plan is in — next step: sign",
    html: shell(body),
    replyTo: TEAM_TO || undefined,
    template: "build_plan_confirmation",
    ref: opts.ref,
  });
}

// ── Customer: Readiness Review request ───────────────────────────────────────

// Sent as soon as a review is requested. It carries the payment link, so the
// request survives a closed tab or a failed checkout.
export async function sendReviewConfirmation(opts: {
  to: string;
  company: string;
  ref: string;
  payUrl: string;
}): Promise<boolean> {
  return send({
    to: opts.to,
    subject: "Your Readiness Review request: payment link",
    html: reviewConfirmationHtml(opts),
    replyTo: TEAM_TO || undefined,
    template: "review_confirmation",
    ref: opts.ref,
  });
}

export function reviewConfirmationHtml(opts: { company: string; ref: string; payUrl: string }): string {
  const forCompany = opts.company ? ` for ${opts.company}` : "";
  const body =
    eyebrow("Review requested") +
    heading("We have your request") +
    paragraph(`Thanks, we've received your Readiness Review request${forCompany}. Your reference number is ${opts.ref}.`) +
    paragraph(
      `Your review is booked once the ${usd(priceFor("review").total)} payment goes through. If you have already paid, there is nothing more to do here.`,
    ) +
    button("Pay for your review", opts.payUrl) +
    `<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:${LIGHT};">After you pay, we email you within one business day to arrange access. ` +
    `Please don't send passwords or keys by email. Check progress anytime in <a href="${escapeHtml(statusUrl(opts.ref))}" style="color:${TEAL};">your portal</a>.</p>`;

  return shell(body);
}

// ── Customer: Managed Systems plans ──────────────────────────────────────────

/** Invites a client to choose a plan. The choice, the terms and the payment all
 *  happen in the portal, after they sign in. */
export async function sendPlanOffer(opts: { to: string; company: string; ref: string }): Promise<boolean> {
  return send({
    to: opts.to,
    subject: "Keep your system secure and running",
    html: planOfferHtml(opts),
    replyTo: TEAM_TO || undefined,
    template: "plan_offer",
    ref: opts.ref,
  });
}

export function planOfferHtml(opts: { company: string; ref: string }): string {
  const forCompany = opts.company ? ` for ${opts.company}` : "";
  const body =
    eyebrow("Managed Systems") +
    heading("Keep your system secure and running") +
    paragraph(
      `The work${forCompany} is delivered. With a monthly plan we host your system, keep it patched and backed up, and keep improving it.`,
    ) +
    Object.values(PLANS)
      .map(p =>
        paragraph(`${p.name}, ${usd(p.monthlyUsd)} a month: ${p.improvementsPerMonth} improvements a month. ${p.responseLabel}.`),
      )
      .join("") +
    paragraph(`There is a ${PLAN_MIN_MONTHS}-month minimum, then it continues month to month until you cancel.`) +
    button("Choose a plan", statusUrl(opts.ref)) +
    `<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:${LIGHT};">The button opens your portal, where you sign in with an emailed link. ` +
    `Reply times count business hours only: ${escapeHtml(BUSINESS_HOURS.label)}.</p>`;

  return shell(body);
}

type PlanStarted = { planName: string; amountCents: number; minTermEndsAt: string | null; ref: string };

export async function sendPlanStarted(opts: PlanStarted & { to: string }): Promise<boolean> {
  return send({
    to: opts.to,
    subject: `Your ${opts.planName} plan has started`,
    html: planStartedHtml(opts),
    replyTo: TEAM_TO || undefined,
    template: "plan_started",
    ref: opts.ref,
  });
}

export function planStartedHtml(opts: PlanStarted): string {
  const until = opts.minTermEndsAt
    ? new Date(opts.minTermEndsAt).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "";
  const body =
    eyebrow("Managed Systems") +
    heading(`Your ${opts.planName} plan has started`) +
    paragraph(`Your card is charged ${usd(opts.amountCents / 100)} every month until you cancel. Stripe emails you a receipt each time.`) +
    (until ? paragraph(`Your minimum term ends on ${until}. From then on you can cancel anytime in your portal.`) : "") +
    paragraph("Use your portal to ask for support or a change, see your monthly security checks, or update your card.") +
    button("Open my portal", statusUrl(opts.ref)) +
    `<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:${LIGHT};">Reply times start when you send a request in the portal, and count business hours only: ${escapeHtml(BUSINESS_HOURS.label)}.</p>`;

  return shell(body);
}

// ── Support requests ─────────────────────────────────────────────────────────

type SupportReceived = { ref: string; request: Pick<SupportRequest, "number" | "subject" | "response_due_at"> };

/** Confirms a request, with the time we will reply by. */
export async function sendSupportReceived(opts: SupportReceived & { to: string }): Promise<boolean> {
  return send({
    to: opts.to,
    // The same reference our replies use, so it all stays easy to find.
    subject: `${requestRef(opts.request)}: ${opts.request.subject} (${opts.ref})`,
    html: supportReceivedHtml(opts),
    replyTo: COMPANY.supportEmail,
    template: "support_received",
    ref: opts.ref,
  });
}

export function supportReceivedHtml({ ref, request }: SupportReceived): string {
  const body =
    eyebrow("Request received") +
    heading(`We have your request, ${requestRef(request)}`) +
    paragraph(request.subject) +
    paragraph(
      request.response_due_at
        ? `We will reply by ${dueLabel(request.response_due_at)}.`
        : "We will look into it and reply by email.",
    ) +
    button("Open my portal", statusUrl(ref)) +
    `<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:${LIGHT};">Please don't send passwords or keys by email.</p>`;

  return shell(body);
}

/** Tells the team about a new request, or one that needs a reply soon. */
export async function sendSupportAlert(opts: {
  kind: "new" | "due";
  ref: string;
  company: string;
  request: SupportRequest;
}): Promise<boolean> {
  const { request, company, ref } = opts;
  const due = request.response_due_at ? dueLabel(request.response_due_at) : "";
  const who = company || request.requester_email;
  const late = !!request.response_due_at && Date.parse(request.response_due_at) < Date.now();
  const chase = late ? "Reply overdue" : "Reply due soon";

  return sendTeamAlert({
    subject:
      opts.kind === "due"
        ? `${chase}: ${requestRef(request)}, ${who}`
        : `New request ${requestRef(request)}: ${who}${due ? ` (reply by ${due})` : ""}`,
    heading: opts.kind === "due" ? `${chase}, and nobody has answered` : "A client sent a support request",
    ref,
    rows: [
      ["Reply by", due || "No target (warranty)"],
      ["Client", company],
      ["Email", request.requester_email],
      ["Type", REQUEST_TYPES[request.type]],
      ["Title", request.subject],
      ["Details", request.body.slice(0, 600)],
      ["Reference", ref],
    ],
    link: { label: "Open the request", url: `${SITE_URL}/admin/support/${request.id}` },
  });
}

// ── Customer: automated follow-ups ───────────────────────────────────────────

export async function sendFollowUp(opts: {
  to: string;
  subject: string;
  heading: string;
  paragraphs: string[];
  cta: string;
  ctaUrl: string;
  unsubscribeUrl: string;
  template?: string;
  ref?: string | null;
  leadId?: string | null;
}): Promise<boolean> {
  const body = heading(opts.heading) + opts.paragraphs.map(paragraph).join("") + button(opts.cta, opts.ctaUrl);
  const footer =
    `You're receiving this because you used The Start Up's free audit, Build Plan or Readiness Review form. ` +
    `<a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:${LIGHT};">Unsubscribe from reminders</a>`;

  return send({
    to: opts.to,
    subject: opts.subject,
    html: shell(body, footer),
    replyTo: TEAM_TO || undefined,
    headers: { "List-Unsubscribe": `<${opts.unsubscribeUrl}>` },
    template: opts.template || "follow_up",
    ref: opts.ref || null,
    leadId: opts.leadId || null,
  });
}

// ── Team: alerts ─────────────────────────────────────────────────────────────

type AlertValue = string | number | null | undefined;

// Internal notification for funnel events (new lead, Build Plan, signature,
// payment). Best-effort; skipped when no team inbox is configured.
export async function sendTeamAlert(opts: {
  subject: string;
  heading: string;
  rows: [string, AlertValue][];
  link?: { label: string; url: string };
  ref?: string | null;
}): Promise<boolean> {
  if (!TEAM_TO) return false;
  const rows = opts.rows
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
    .map(
      ([k, v]) =>
        `<tr><td style="padding:5px 14px 5px 0;font-size:12px;color:${LIGHT};white-space:nowrap;vertical-align:top;">${escapeHtml(k)}</td>` +
        `<td style="padding:5px 0;font-size:13px;line-height:1.5;color:${DARK};">${escapeHtml(String(v))}</td></tr>`,
    )
    .join("");
  const body =
    eyebrow("Team alert") +
    heading(opts.heading) +
    `<table style="border-collapse:collapse;margin:0 0 20px;">${rows}</table>` +
    (opts.link ? button(opts.link.label, opts.link.url) : "");

  return send({
    to: TEAM_TO,
    subject: opts.subject,
    html: shell(body),
    template: "team_alert",
    ref: opts.ref || null,
  });
}

// Notify the internal team that a customer requested an update. Best-effort.
export async function sendTeamUpdateRequest(opts: {
  ref: string;
  email: string;
  message: string;
}): Promise<boolean> {
  return sendTeamAlert({
    subject: `Update requested — ${opts.ref}`,
    heading: "A customer requested an update",
    ref: opts.ref,
    rows: [
      ["Reference", opts.ref],
      ["Email", opts.email],
      ["Message", opts.message],
    ],
  });
}
