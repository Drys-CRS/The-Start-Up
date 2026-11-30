# The Start Up

The website, checkout, client portal and admin for The Start Up (tsu.agency), a division of Cyber Retaliator
Solutions LLC. We build, secure and run business systems for firms that hold client records.

## What we sell

| Offer | How it's sold |
|---|---|
| Production Readiness Review | Request form and payment at `/readiness-review` |
| 30-Day Build, and Advanced | Build Plan form at `/calculator?step=buildplan`, signed at `/sign`. Always sold with a plan. |
| Managed Systems plan | With a build, or chosen in the portal (`/status`) after delivery |

**Every price, plan allowance, reply time, minimum term and warranty is in `lib/pricing.ts`.** Never type one
anywhere else.

## How it fits together

- **Next.js 14 (App Router) on Vercel.** Pushing to `main` deploys to production.
- **Monday.com** holds the live stage of every deal. Board and column ids are in `lib/monday.ts`, and the list of
  stages is in `lib/status.ts`. Reviews and builds share the Scope Locks board but never share a stage name.
- **Supabase (Postgres)** holds our own records. Row-level security is on with no policies, so only server code can
  read them. Schema changes since 30 November 2026 are in `supabase/migrations`. Earlier ones are only in Supabase.
- **Stripe** takes payments through Checkout, with prices from `lib/pricing.ts`. The webhook is
  `/api/stripe-webhook`.
- **Resend** sends email from the app. **Microsoft Graph** sends and syncs mail for the support mailbox.
- **Scheduled jobs** are in `vercel.json`, and need `CRON_SECRET`.

## Rules for payments

- Signing saves the total, the plan and its price. Later payments charge those figures. If they can't be read, we
  refuse the payment.
- Only a paid checkout moves a deal forward. Payments are by card only.
- The webhook saves first, then claims the event, then sends emails. If a save fails it answers 500, and Stripe
  tries again.
- No subscription exists before delivery. A build's plan starts when its balance is paid, or in the portal if the
  client paid another way.
- Double payments alert the team. They are never refunded automatically.

## Moving a deal along (admin)

Admin is at `/admin`, with an emailed sign-in link. On a deal page:

- **Awaiting MVP Approval** emails the client and asks for the 80% payment.
- **Ready for Handover** emails the client and asks for the balance, which also starts their plan.
- **Delivered**, set by hand for a client who paid by wire, starts the warranty but not the plan. Send them the plan
  offer.

Support requests are at `/admin/support`, plans and monthly security checks at `/admin/plans`, and the 30-day test
at `/admin/scoreboard`.

## Running it locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

**Local runs use whatever is in `.env.local`.** With the real Monday, Supabase and email values, test submissions
go to the live systems. Use Stripe test keys, and name test deals TEST.

`.env.example` doesn't list every setting. The app also uses `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`PORTAL_SESSION_SECRET` and `ADMIN_EMAILS` (extra admin addresses, separated by commas).

There is no test suite in this repo. `npm run build` checks types, and is the only automated check.
