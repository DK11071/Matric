import type Stripe from "stripe";
import { hasPaidAccess, type SubscriptionStatus, type User } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getPlan, type Plan, type PlanId } from "@/lib/plans";
import { getStripe, planForPriceId, priceIdFor } from "@/lib/stripe";

/**
 * Stripe billing. The subscription table is only ever written from data read
 * back from Stripe's API (never from the browser or a redirect URL), so access
 * always reflects what Stripe says the customer has paid for.
 */

/** A billing request the user can't make, with the HTTP status to return. */
export class BillingError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "BillingError";
    this.status = status;
  }
}

/** Subscription states that already hold (or are completing) a subscription. */
const OPEN_STATUSES = new Set<string>(["active", "trialing", "past_due", "unpaid", "paused", "incomplete"]);

// Highest first: which subscription represents the customer when there are several.
const STATUS_PRIORITY: Record<string, number> = {
  active: 7,
  trialing: 6,
  past_due: 5,
  unpaid: 4,
  paused: 3,
  incomplete: 2,
  canceled: 1,
  incomplete_expired: 0,
};

function assertCanBill(user: User) {
  if (user.isDemo) {
    throw new BillingError("Billing is turned off for the shared demo account. Create your own account to subscribe.", 403);
  }
}

async function withUserLock<T>(userId: string, fn: (client: import("pg").PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('billing:' || $1))", [userId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** The user's Stripe customer, created once and stored against their Matric account. */
async function ensureCustomer(user: User, db: import("pg").PoolClient): Promise<string> {
  const { rows } = await db.query<{ stripe_customer_id: string | null }>(
    "SELECT stripe_customer_id FROM subscription WHERE user_id = $1",
    [user.id],
  );
  if (rows[0]?.stripe_customer_id) return rows[0].stripe_customer_id;

  const customer = await getStripe().customers.create(
    { email: user.email, name: user.name ?? undefined, metadata: { matric_user_id: user.id } },
    // Retries (or a racing request) reuse the same customer instead of creating another.
    { idempotencyKey: `matric-customer-${user.id}` },
  );
  await db.query(
    `INSERT INTO subscription (user_id, stripe_customer_id) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET stripe_customer_id = EXCLUDED.stripe_customer_id, updated_at = now()`,
    [user.id, customer.id],
  );
  return customer.id;
}

/** Confirms the configured Stripe price matches the plan, so a misconfigured price can't overcharge. */
async function verifyPrice(plan: Plan, priceId: string) {
  const price = await getStripe().prices.retrieve(priceId);
  const ok =
    price.active &&
    price.currency === "usd" &&
    price.recurring?.interval === "month" &&
    price.recurring.interval_count === 1 &&
    price.unit_amount === plan.price * 100;
  if (!ok) {
    console.error(`Stripe price ${priceId} doesn't match the ${plan.id} plan ($${plan.price}/month USD).`);
    throw new BillingError("Checkout isn't configured correctly for this plan. Please try again later.", 503);
  }
}

function originOf(request: Request): string {
  // Redirect back to the deployment that served the request, never a host from the body.
  const url = new URL(request.url);
  const allowed = ["localhost:3000", process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL];
  const host = request.headers.get("host") ?? url.host;
  if (allowed.includes(host)) return `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
  return process.env.BETTER_AUTH_URL ?? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
}

export async function createCheckoutSession(user: User, planId: PlanId, request: Request): Promise<{ url: string }> {
  assertCanBill(user);
  const plan = getPlan(planId);
  if (!plan || !plan.paid) throw new BillingError("Choose a paid plan.", 400);
  if (!plan.purchasable) throw new BillingError(`The ${plan.name} plan isn't available to buy yet.`, 400);
  const priceId = priceIdFor(plan.id);
  if (!priceId) throw new BillingError("Checkout isn't configured for this plan yet.", 503);

  const stripe = getStripe();
  await verifyPrice(plan, priceId);
  const origin = originOf(request);

  return withUserLock(user.id, async (db) => {
    const customerId = await ensureCustomer(user, db);

    // Never start a second subscription: send existing subscribers to the billing portal.
    const existing = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 });
    if (existing.data.some((sub) => OPEN_STATUSES.has(sub.status))) {
      await syncCustomer(customerId);
      throw new BillingError("You already have a subscription. Use Manage billing to change it.", 409);
    }

    // Reuse a checkout that's still open for the same price rather than opening another.
    const open = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 10 });
    const reusable = open.data.find((session) => session.metadata?.matric_price_id === priceId && session.url);
    if (reusable?.url) return { url: reusable.url };

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: { matric_user_id: user.id, matric_price_id: priceId },
      subscription_data: { metadata: { matric_user_id: user.id } },
      success_url: `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/billing/cancelled`,
      allow_promotion_codes: false,
    });
    if (!session.url) throw new BillingError("Stripe didn't return a checkout page. Please try again.", 502);
    return { url: session.url };
  });
}

export async function createPortalSession(user: User, request: Request): Promise<{ url: string }> {
  assertCanBill(user);
  const { rows } = await pool.query<{ stripe_customer_id: string | null }>(
    "SELECT stripe_customer_id FROM subscription WHERE user_id = $1",
    [user.id],
  );
  const customerId = rows[0]?.stripe_customer_id;
  if (!customerId) throw new BillingError("You don't have a billing account yet.", 409);
  const session = await getStripe().billingPortal.sessions.create({
    customer: customerId,
    return_url: `${originOf(request)}/account`,
  });
  return { url: session.url };
}

function periodEnd(sub: Stripe.Subscription): Date | null {
  // Billing periods live on subscription items in current API versions.
  const ends = sub.items.data.map((item) => item.current_period_end).filter((t): t is number => typeof t === "number");
  return ends.length ? new Date(Math.max(...ends) * 1000) : null;
}

/**
 * Pulls the customer's subscriptions from Stripe and stores the one that
 * represents them. Reading current state from Stripe (rather than applying
 * each event's payload) makes duplicate and out-of-order webhooks harmless.
 */
export async function syncCustomer(customerId: string): Promise<{ userId: string } | null> {
  const { rows } = await pool.query<{ user_id: string }>("SELECT user_id FROM subscription WHERE stripe_customer_id = $1", [
    customerId,
  ]);
  const userId = rows[0]?.user_id;
  // Only customers Matric created are linked; anything else is ignored.
  if (!userId) return null;

  const subs = await getStripe().subscriptions.list({ customer: customerId, status: "all", limit: 20 });
  const known = subs.data.filter((sub) => planForPriceId(sub.items.data[0]?.price.id));
  const best = [...known].sort(
    (a, b) => (STATUS_PRIORITY[b.status] ?? -1) - (STATUS_PRIORITY[a.status] ?? -1) || b.created - a.created,
  )[0];
  if (known.filter((sub) => sub.status === "active" || sub.status === "trialing").length > 1) {
    console.error(`Customer ${customerId} has more than one active Matric subscription; review in Stripe.`);
  }

  if (!best) {
    await pool.query(
      `UPDATE subscription SET plan = 'student', status = 'active', stripe_subscription_id = NULL, stripe_price_id = NULL,
         current_period_end = NULL, cancel_at_period_end = false, stripe_synced_at = now(), updated_at = now()
       WHERE user_id = $1`,
      [userId],
    );
    return { userId };
  }

  const priceId = best.items.data[0].price.id;
  await pool.query(
    `UPDATE subscription SET plan = $2, status = $3, stripe_subscription_id = $4, stripe_price_id = $5,
       current_period_end = $6, cancel_at_period_end = $7, stripe_synced_at = now(), updated_at = now()
     WHERE user_id = $1`,
    [userId, planForPriceId(priceId), best.status as SubscriptionStatus, best.id, priceId, periodEnd(best), best.cancel_at_period_end || Boolean(best.cancel_at)],
  );
  return { userId };
}

/**
 * Checks a returning checkout session with Stripe before saying anything about
 * access. The session must belong to this user's Stripe customer.
 */
export async function confirmCheckout(user: User, sessionId: string): Promise<"active" | "processing" | "not_found"> {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) return "not_found";
  const { rows } = await pool.query<{ stripe_customer_id: string | null }>(
    "SELECT stripe_customer_id FROM subscription WHERE user_id = $1",
    [user.id],
  );
  const customerId = rows[0]?.stripe_customer_id;
  if (!customerId) return "not_found";

  let session: Stripe.Checkout.Session;
  try {
    session = await getStripe().checkout.sessions.retrieve(sessionId);
  } catch {
    return "not_found";
  }
  const sessionCustomer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (sessionCustomer !== customerId) return "not_found";

  await syncCustomer(customerId);
  const { rows: synced } = await pool.query<{ plan: PlanId; status: SubscriptionStatus }>(
    "SELECT plan, status FROM subscription WHERE user_id = $1",
    [user.id],
  );
  const paid = synced[0] && hasPaidAccess({ plan: synced[0].plan, subscriptionStatus: synced[0].status });
  return paid && session.status === "complete" ? "active" : "processing";
}

const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
  "invoice.payment_action_required",
]);

function customerOf(event: Stripe.Event): string | null {
  const object = event.data.object as { customer?: string | { id: string } | null };
  const customer = object.customer;
  return typeof customer === "string" ? customer : (customer?.id ?? null);
}

export type WebhookResult = "processed" | "duplicate" | "ignored";

/**
 * Handles one verified webhook event exactly once. The event id is recorded
 * first; a replay of an event that already processed is skipped, and a
 * failed attempt can be retried by Stripe.
 */
export async function processWebhookEvent(event: Stripe.Event): Promise<WebhookResult> {
  const customerId = customerOf(event);
  const { rows } = await pool.query<{ processed_at: Date | null }>(
    `INSERT INTO stripe_event (id, type, customer_id, created_at, attempts)
     VALUES ($1, $2, $3, to_timestamp($4), 1)
     ON CONFLICT (id) DO UPDATE SET attempts = stripe_event.attempts + 1
     RETURNING processed_at`,
    [event.id, event.type, customerId, event.created],
  );
  if (rows[0]?.processed_at) return "duplicate";

  try {
    if (HANDLED_EVENTS.has(event.type) && customerId) await syncCustomer(customerId);
    await pool.query("UPDATE stripe_event SET processed_at = now(), error = NULL WHERE id = $1", [event.id]);
    return HANDLED_EVENTS.has(event.type) ? "processed" : "ignored";
  } catch (error) {
    await pool.query("UPDATE stripe_event SET error = $2 WHERE id = $1", [event.id, String((error as Error).message).slice(0, 500)]);
    throw error;
  }
}
