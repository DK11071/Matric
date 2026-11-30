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
| `/dashboard` | Saved selections and current plan |
| `/selections/new` | New material selection brief |
| `/account` | Profile, plan and billing |
| `POST /api/selections` | Validates a brief and runs the selection (server side) |
| `POST /api/checkout` | Starts Stripe checkout for a paid plan |

## Integrations still to build

Nothing below is faked. Until an integration is built, its entry point throws
`NotConnectedError` (`lib/integrations.ts`), and the app shows a plain "isn't
switched on yet" message. Briefs are already saved to the database as drafts.

**Server-side AI** (`lib/selections.ts`)
- Implement `runSelection()`. Keep the API key in a server-only environment
  variable and validate the model's output against `SelectionResult` before saving it.
- `lib/selection-input.ts` is imported by the browser form, so keep provider SDKs
  out of it.

**Stripe checkout** (`lib/billing.ts`)
- Implement `createCheckoutSession()` using the price IDs from the environment
  and return the session URL. The account page redirects to it.
- Add a webhook route that verifies `STRIPE_WEBHOOK_SECRET` and updates the user's
  plan. Don't trust the redirect back from Stripe alone.
