/**
 * Checks that a Stripe key can do everything Matric needs, without charging anyone.
 * It creates a temporary customer, opens and immediately expires a checkout session,
 * opens a billing portal session, then deletes the customer. Prints no secrets.
 *
 * Usage: STRIPE_SECRET_KEY=... STRIPE_PRICE_DESIGNER=... STRIPE_PRICE_TEAM=... npm run stripe:check
 */
import Stripe from "stripe";

const PLANS = [
  { name: "Designer", env: "STRIPE_PRICE_DESIGNER", cents: 1900 },
  { name: "Team", env: "STRIPE_PRICE_TEAM", cents: 4900 },
];

let failures = 0;

async function step<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
  try {
    const result = await fn();
    console.log(`PASS  ${label}`);
    return result;
  } catch (error) {
    failures++;
    const e = error as { type?: string; code?: string; message?: string };
    const message = (e.message ?? String(error)).replace(/(sk|rk)_(live|test)_[A-Za-z0-9]+/g, "<key>");
    console.log(`FAIL  ${label}: ${e.code ?? e.type ?? ""} ${message}`);
    return undefined;
  }
}

async function main() {
  const key = (process.env.STRIPE_SECRET_KEY ?? "").trim();
  const format = key.match(/^(sk|rk)_(test|live)_/);
  if (!format) {
    console.log("FAIL  STRIPE_SECRET_KEY is missing or isn't a Stripe secret or restricted key.");
    process.exit(1);
  }
  console.log(`Key: ${format[1] === "rk" ? "restricted" : "standard"} ${format[2]}-mode key`);
  const stripe = new Stripe(key, { maxNetworkRetries: 1, timeout: 20_000 });

  for (const plan of PLANS) {
    const id = process.env[plan.env];
    await step(`${plan.name} price (${id ?? "not set"}) is $${plan.cents / 100}/month USD, active`, async () => {
      if (!id) throw new Error(`${plan.env} not set`);
      const price = await stripe.prices.retrieve(id);
      const ok =
        price.active &&
        price.livemode === (format[2] === "live") &&
        price.currency === "usd" &&
        price.unit_amount === plan.cents &&
        price.recurring?.interval === "month" &&
        price.recurring.interval_count === 1;
      if (!ok) {
        throw new Error(
          `found ${price.currency} ${price.unit_amount} per ${price.recurring?.interval_count} ${price.recurring?.interval}, active=${price.active}, livemode=${price.livemode}`,
        );
      }
    });
  }

  const customer = await step("Create customers", () =>
    stripe.customers.create({ email: "permission-check@example.com", metadata: { matric_permission_check: "1" } }),
  );
  if (customer) {
    const session = await step("Create checkout sessions", () =>
      stripe.checkout.sessions.create({
        mode: "subscription",
        customer: customer.id,
        line_items: [{ price: process.env.STRIPE_PRICE_DESIGNER!, quantity: 1 }],
        success_url: "https://example.com/success?session_id={CHECKOUT_SESSION_ID}",
        cancel_url: "https://example.com/cancelled",
      }),
    );
    await step("List checkout sessions", () => stripe.checkout.sessions.list({ customer: customer.id, limit: 1 }));
    if (session) await step("Retrieve and expire checkout sessions", async () => {
      await stripe.checkout.sessions.retrieve(session.id);
      await stripe.checkout.sessions.expire(session.id);
    });
    await step("List subscriptions", () => stripe.subscriptions.list({ customer: customer.id, status: "all", limit: 1 }));
    await step("Open the customer portal (needs saved portal settings)", () =>
      stripe.billingPortal.sessions.create({ customer: customer.id, return_url: "https://example.com/account" }),
    );
    await step("Delete the temporary customer", () => stripe.customers.del(customer.id));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed. Nothing was charged.`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
