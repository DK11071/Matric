# Matric

AI-powered materials selection for engineering students and designers. Built by Drew Keyser.

Next.js (App Router, TypeScript), deployed on Vercel.

## Run it locally

1. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL` (a Neon `dev` branch),
   `BETTER_AUTH_SECRET` and `DEMO_ACCOUNT_PASSWORD`.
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
- **Limits:** one running analysis per user, 5 per 10 minutes, 25 a month on the free plan
  and 300 on paid plans (`lib/selections.ts`).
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

### Going live (not enabled)

Each step is manual. Live payments stay off until step 8.

1. **Activate the Stripe account** for live payments: business details, bank account,
   statement descriptor and support contact (Stripe dashboard > Settings > Business).
2. **Public policies.** Stripe expects a live business site to show terms of service, a privacy
   policy, a refund or cancellation policy and a contact method. Add these before taking money.
3. **Live prices and portal.** In live mode, create Matric Designer ($19.00 USD monthly) and
   Matric Team ($49.00 USD monthly), and save the customer portal settings (cancel at period end,
   update payment methods). Team stays unpurchasable in the app.
4. **Failed payments.** Live mode > Settings > Billing > Revenue recovery: when retries are
   exhausted, **cancel the subscription** or **mark it unpaid**. Both remove paid access. Never
   "leave it past due", which would keep access indefinitely.
5. **Live webhook.** Add an endpoint for `https://<production domain>/api/stripe/webhook` with
   these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`, `invoice.payment_action_required`.
   Production is public, so no Vercel bypass parameter is needed.
6. **Vercel Production variables** (Production only, Sensitive): live `STRIPE_SECRET_KEY`, the live
   endpoint's `STRIPE_WEBHOOK_SECRET`, live `STRIPE_PRICE_DESIGNER` and `STRIPE_PRICE_TEAM`.
   Confirm `ANTHROPIC_API_KEY`, `BETTER_AUTH_SECRET`, `DEMO_ACCOUNT_PASSWORD` and the Neon
   `DATABASE_URL` variables are set for Production too.
7. **Back up production data:** in Neon, create a branch of the production branch (e.g.
   `pre-launch`) so it can be restored. The first production build runs every migration and
   creates the demo account.
8. **Approve and deploy:** set `STRIPE_LIVE_PAYMENTS_APPROVED=true` for Production, then merge
   `saas-foundation` into `main`. This replaces the page at the production URL.
9. **Verify:** demo login and one analysis; sign up; one real Designer purchase with your own
   card, confirm access and the webhook, then cancel and refund it in the Stripe dashboard.

**Rollback:** Vercel > Deployments > previous production deployment > Instant Rollback. To stop
taking payments without a redeploy of code, remove `STRIPE_LIVE_PAYMENTS_APPROVED` and redeploy;
checkout then refuses live keys.
