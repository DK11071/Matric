# Matric

AI-powered materials selection for engineering students and designers. Built by Drew Keyser.

Next.js (App Router, TypeScript), deployed on Vercel.

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000. `npm run build` makes a production build.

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
`NotConnectedError` (`lib/integrations.ts`), and the pages and API routes show a
plain "isn't switched on yet" message. Environment variables are listed in
`.env.example`.

**Neon PostgreSQL authentication** (`lib/auth.ts`)
- `getAuthState()` returns `"not-connected"` today. Make it return `"signed-out"` or
  `"signed-in"` from the real session. Pages behind `requireUser()` then redirect
  signed-out visitors to `/login`.
- Implement `signUp`, `logIn`, `logOut` and `updateProfile`, and `listSelections` in
  `lib/selections.ts`. The forms and server actions already validate input.
- Show account data only when the state is `"signed-in"`.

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
