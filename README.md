# Matric

AI-powered materials selection for engineering students and designers. Built by Drew Keyser.

**Live at https://matric-seven.vercel.app** since November 30, 2026, with live Stripe payments.

Next.js (App Router, TypeScript) on Vercel, Neon PostgreSQL, Better Auth, the Anthropic API and Stripe.

## Environments

| | Local | Preview (`saas-foundation`) | Production (`main`) |
| --- | --- | --- | --- |
| URL | http://localhost:3000 | matric-git-saas-foundation-mat-f552.vercel.app (Vercel login required) | https://matric-seven.vercel.app |
| Database | Neon `dev` branch | Neon preview branch per deployment | Neon production branch |
| Stripe | Test mode | Test mode | **Live** |
| Webhook | `stripe listen` | Test endpoint with Vercel bypass parameter | Live endpoint |
| Deploys | — | Every push to `saas-foundation` | Every push to `main` |

Every push to `main` redeploys production and runs migrations, even for documentation-only
changes. Work on `saas-foundation`, check the preview, then fast-forward `main`.

## Run it locally

1. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL` (a Neon `dev` branch),
   `BETTER_AUTH_SECRET`, `DEMO_ACCOUNT_PASSWORD`, `ANTHROPIC_API_KEY`, and Stripe **test-mode**
   values. Never put live Stripe keys in `.env.local`.
2. Install, migrate and start:

```bash
npm install
npm run db:migrate
npm run dev
```

Then open http://localhost:3000.

## Database and accounts

- **Auth:** [Better Auth](https://www.better-auth.com) with email and password, stored in Neon.
  Passwords are hashed (scrypt); sessions live in the `session` table behind an HTTP-only cookie.
- **Tables:** Better Auth owns `user`, `session`, `account` and `verification`.
  Matric adds `subscription` (plan and payment status) and `selection_project`
  (saved briefs and results); see `db/migrations/`.
- **Migrations:** `npm run build` runs `npm run db:migrate` first, so every Vercel
  deployment migrates the Neon branch it's connected to (production, or the preview's
  own branch). New SQL goes in a new numbered file in `db/migrations/`.
- **Demo account:** the same script creates or updates `demo@demo.com` with a verified
  email and the Team plan. Its password comes from `DEMO_ACCOUNT_PASSWORD`.

## Routes

| Path | Page |
| --- | --- |
| `/` | Landing page |
| `/signup`, `/login` | Create an account, log in. `/signup?plan=designer` preselects a plan. |
| `/dashboard` | Your projects and current plan |
| `/selections/new` | New analysis: design brief plus optional engineering details |
| `/selections/[id]` | Saved analysis report (owner only) |
| `/account` | Profile, plan and billing |
| `POST /api/selections` | Validates a brief, runs the analysis and saves it |
| `POST /api/selections/[id]/run` | Runs a saved brief again |
| `/billing/success`, `/billing/cancelled` | Return pages from Stripe Checkout |
| `POST /api/checkout` | Starts Stripe checkout for a paid plan |
| `POST /api/billing/portal` | Opens the Stripe customer portal |
| `POST /api/stripe/webhook` | Stripe webhooks (signature verified) |

## AI materials selection

- **Server only:** `lib/analysis/run.ts` calls the Anthropic API with `ANTHROPIC_API_KEY`
  (model `claude-opus-5-5` at medium effort unless `ANTHROPIC_MODEL` is set). The key never
  reaches the browser.
- **Structured output:** the model must return the schema in `lib/analysis/schema.ts`
  (framing, assumptions, index terms and derivation, screening limits, four to six candidates
  with property ranges in fixed units, recommendation). It's validated again before saving.
- **Matric does the maths:** `lib/analysis/compute.ts` calculates every index value and the
  ranking from the property ranges, applies screening limits, and flags values outside
  physically plausible bounds as likely unit errors. Units are fixed per property in
  `lib/analysis/properties.ts`.
- **Limits:** see [Plans, limits and billing](#plans-limits-and-billing); enforced in
  `lib/selections.ts` before any API call.
- Property values are AI estimates of typical ranges, not certified data, and reports say so.

## Plans, limits and billing

| Plan | Price | Analyses / month | Notes |
| --- | --- | --- | --- |
| Student | Free | 25 | For students; school email isn't verified yet |
| Designer | $19 / month | 100 | Interactive charts, manufacturing checks, printable reports |
| Team | $49 / seat / month | 300 per seat | Not purchasable yet; collaboration isn't built |

- **Limits** live in `lib/limits.ts` and can be overridden with `MATRIC_LIMIT_*` environment
  variables. Every run counts (failed runs included), one runs at a time per user, and there's a
  burst limit of 5 per 10 minutes. The shared demo account is capped at 10 a day.
- **Cost tracking:** each completed analysis stores token usage and an estimated cost.
  `npm run usage:report [days]` prints totals by day, model and plan, with no user details.
- **Checkout** (`POST /api/checkout`) sends only a plan id; the server picks the Stripe price,
  checks it matches the plan, refuses existing subscribers (409), and reuses an open session.
- **Webhooks** (`POST /api/stripe/webhook`) verify Stripe's signature, record each event id once
  (`stripe_event`), and re-read the customer's subscriptions from Stripe. Duplicate and
  out-of-order events can't leave the database wrong.
- **Access** comes from the synced `subscription` row: `active`, `trialing` and `past_due`
  (while Stripe retries) are paid; `unpaid`, `incomplete`, `canceled` and expired are free.
  The `/billing/success` page verifies the session with Stripe before saying anything.
- **Billing portal** (`POST /api/billing/portal`) lets subscribers update cards, see invoices
  and cancel at period end. Configure it in Stripe under Settings > Billing > Customer portal.
- **Demo account** shows Team access for demonstration. It can't open checkout or the portal.

### Local webhook testing

```bash
stripe listen --api-key "$STRIPE_SECRET_KEY" --forward-to localhost:3000/api/stripe/webhook \
  --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.subscription.paused,customer.subscription.resumed,invoice.paid,invoice.payment_failed,invoice.payment_action_required
```

Put the printed signing secret in `.env.local` as `STRIPE_WEBHOOK_SECRET`.

## Production operations

### Launch record (November 30, 2026)

Completed and verified: Stripe account activated; terms, privacy, refunds and contact pages
published; live Designer ($19) and Team ($49) prices; customer portal (update cards, invoices,
cancel at period end; no plan switching); failed payments cancel or mark unpaid after retries;
live webhook with the 12 events below; restricted live key passed `npm run stripe:check`;
Production variables set including `STRIPE_LIVE_PAYMENTS_APPROVED=true`; Neon
`pre-launch-backup` branch; `saas-foundation` fast-forwarded into `main`. Production checks
passed: sign-up and login, demo login, analysis and report, live Designer purchase and access,
billing portal, cancellation and refund.

Webhook events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `checkout.session.expired`,
`customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`,
`customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`,
`invoice.payment_failed`, `invoice.payment_action_required`.

### Production variables (Vercel, Production only)

`DATABASE_URL`, `DATABASE_URL_UNPOOLED` (Neon integration), `BETTER_AUTH_SECRET` (separate from
Preview), `DEMO_ACCOUNT_PASSWORD`, `ANTHROPIC_API_KEY`, `STRIPE_SECRET_KEY` (restricted live key),
`STRIPE_WEBHOOK_SECRET` (live endpoint), `STRIPE_PRICE_DESIGNER`, `STRIPE_PRICE_TEAM`,
`STRIPE_LIVE_PAYMENTS_APPROVED=true`, `SUPPORT_EMAIL`. Optional: `ANTHROPIC_MODEL`,
`MATRIC_LIMIT_*`. Variable changes take effect on the next deployment.

### Runbook

- **Stop taking payments:** remove `STRIPE_LIVE_PAYMENTS_APPROVED` in Vercel and redeploy.
  Checkout then refuses the live key; everything else keeps working.
- **Roll back the site:** Vercel > Deployments > a previous production deployment > Instant
  Rollback. Migrations only add tables and columns, so older code still runs.
- **Restore data:** Neon branch `pre-launch-backup` holds production as it was before launch.
- **Refunds:** Stripe dashboard > Payments > the payment > Refund. Cancelling only stops renewal.
- **Rotate a Stripe key:** create a new restricted key from the same template, check it with
  `STRIPE_SECRET_KEY="$(pbpaste)" STRIPE_PRICE_DESIGNER=… STRIPE_PRICE_TEAM=… npm run stripe:check`,
  update Vercel, redeploy, then delete the old key.
- **Webhook health:** Stripe > Developers > Webhooks > production endpoint. Failed deliveries
  are retried by Stripe; after fixing a cause, they sync on the next attempt.
- **API cost:** `npm run usage:report 30` against the production `DATABASE_URL` (run locally with
  it exported in your shell, not saved to `.env.local`).
- **Limits:** change `MATRIC_LIMIT_*` in Vercel and redeploy; update `lib/plans.ts` copy to match.
- **Policies:** edit the pages under `app/(site)/` and bump `policiesUpdated` in `lib/site.ts`.

### Known limitations

- Team is not purchasable; shared projects, libraries and seats aren't built.
- Student eligibility (school email) isn't verified.
- No self-service account deletion or data export; handled by email via `SUPPORT_EMAIL`.
- Matric sends no email itself (receipts come from Stripe if enabled there).
- Material properties are AI estimates of typical ranges, labelled as such in every report.
