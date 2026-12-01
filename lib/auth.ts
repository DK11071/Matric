import { betterAuth } from "better-auth";
import { isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth-options";
import { databaseConfigured, pool } from "@/lib/db";
import { demoEmail } from "@/lib/limits";
import type { PlanId } from "@/lib/plans";

const vercelHosts = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
].filter((host): host is string => Boolean(host));

export const auth = betterAuth({
  ...authOptions(pool),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: {
    // Only this deployment's own hosts; never a wildcard such as *.vercel.app.
    allowedHosts: ["localhost:3000", ...vercelHosts],
    fallback:
      process.env.BETTER_AUTH_URL ??
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : "http://localhost:3000"),
  },
  // Lets server actions set and clear the session cookie.
  plugins: [nextCookies()],
});

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export type User = {
  id: string;
  email: string;
  name: string | null;
  plan: PlanId;
  subscriptionStatus: SubscriptionStatus;
  /** Set from the database by webhook sync; never from the browser. */
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  hasBillingAccount: boolean;
  /** The shared assignment demo login: Team access for demonstration, billing disabled. */
  isDemo: boolean;
};

export type AuthState =
  | { status: "not-connected" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: User };

/**
 * True when the user's plan is paid and the subscription is in good standing.
 * past_due keeps access while Stripe retries the payment; unpaid, canceled,
 * incomplete and expired subscriptions don't.
 */
export function hasPaidAccess(user: Pick<User, "plan" | "subscriptionStatus">): boolean {
  return (
    user.plan !== "student" &&
    (user.subscriptionStatus === "active" || user.subscriptionStatus === "trialing" || user.subscriptionStatus === "past_due")
  );
}

/** The plan whose allowances and features apply right now. */
export function effectivePlan(user: Pick<User, "plan" | "subscriptionStatus">): PlanId {
  return hasPaidAccess(user) ? user.plan : "student";
}

async function loadUser(session: { id: string; email: string; name: string }): Promise<User> {
  const { rows } = await pool.query<{
    plan: PlanId;
    status: SubscriptionStatus;
    cancel_at_period_end: boolean;
    current_period_end: Date | null;
    stripe_customer_id: string | null;
  }>(
    "SELECT plan, status, cancel_at_period_end, current_period_end, stripe_customer_id FROM subscription WHERE user_id = $1",
    [session.id],
  );
  const row = rows[0];
  return {
    id: session.id,
    email: session.email,
    name: session.name || null,
    plan: row?.plan ?? "student",
    subscriptionStatus: row?.status ?? "active",
    cancelAtPeriodEnd: row?.cancel_at_period_end ?? false,
    currentPeriodEnd: row?.current_period_end?.toISOString() ?? null,
    hasBillingAccount: Boolean(row?.stripe_customer_id),
    isDemo: session.email.toLowerCase() === demoEmail(),
  };
}

/**
 * Reads the current session from the request cookies. "not-connected" means
 * the database or auth secret isn't configured; it never grants access to data.
 */
export async function getAuthState(): Promise<AuthState> {
  if (!databaseConfigured()) return { status: "not-connected" };
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { status: "signed-out" };
  return { status: "signed-in", user: await loadUser(session.user) };
}

/**
 * For pages that need an account. Signed-out visitors are sent to log in;
 * pages must show no account data unless the state is "signed-in".
 */
export async function requireUser(returnTo: string): Promise<AuthState> {
  const state = await getAuthState();
  if (state.status === "signed-out") {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  return state;
}

/** A failure the person can fix, with the form field it belongs to when there is one. */
export class AuthError extends Error {
  readonly field?: "name" | "email" | "password";

  constructor(message: string, field?: AuthError["field"]) {
    super(message);
    this.name = "AuthError";
    this.field = field;
  }
}

function toAuthError(error: unknown): never {
  if (isAPIError(error)) {
    const code = String(error.body?.code ?? "");
    if (code.startsWith("USER_ALREADY_EXISTS")) {
      throw new AuthError("An account with this email already exists. Log in instead.", "email");
    }
    if (code === "INVALID_EMAIL_OR_PASSWORD") throw new AuthError("Email or password is incorrect.");
    if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG") {
      throw new AuthError(error.body?.message ?? "Choose a different password.", "password");
    }
    if (error.statusCode === 429) throw new AuthError("Too many attempts. Wait a minute and try again.");
  }
  throw error;
}

export type SignUpInput = { name: string; email: string; password: string };
export type LogInInput = { email: string; password: string };
export type ProfileInput = { name: string };

export async function signUp(input: SignUpInput): Promise<void> {
  try {
    const result = await auth.api.signUpEmail({ body: input, headers: await headers() });
    // Everyone starts on the free plan; paid plans change only through checkout.
    await pool.query("INSERT INTO subscription (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [
      result.user.id,
    ]);
  } catch (error) {
    toAuthError(error);
  }
}

export async function logIn(input: LogInInput): Promise<void> {
  try {
    await auth.api.signInEmail({ body: input, headers: await headers() });
  } catch (error) {
    toAuthError(error);
  }
}

export async function logOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
}

export async function updateProfile(input: ProfileInput): Promise<void> {
  try {
    await auth.api.updateUser({ body: { name: input.name }, headers: await headers() });
  } catch (error) {
    toAuthError(error);
  }
}
