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
| `POST /api/checkout` | Starts Stripe checkout for a paid plan |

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

## Integrations still to build

Nothing below is faked. Until an integration is built, its entry point throws
`NotConnectedError` (`lib/integrations.ts`), and the app shows a plain "isn't
switched on yet" message.

**Stripe checkout** (`lib/billing.ts`)
- Implement `createCheckoutSession()` using the price IDs from the environment
  and return the session URL. The account page redirects to it.
- Add a webhook route that verifies `STRIPE_WEBHOOK_SECRET` and updates the user's
  row in `subscription`. Don't trust the redirect back from Stripe alone.
