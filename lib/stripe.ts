import Stripe from "stripe";
import { NotConnectedError } from "@/lib/integrations";
import type { PlanId } from "@/lib/plans";

/**
 * Server-only Stripe access. Live keys are refused unless live payments have
 * been explicitly approved with STRIPE_LIVE_PAYMENTS_APPROVED=true.
 */
let client: Stripe | undefined;

export class BillingConfigError extends Error {}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_DESIGNER);
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new NotConnectedError("payments");
  if (key.startsWith("sk_live_") && process.env.STRIPE_LIVE_PAYMENTS_APPROVED !== "true") {
    throw new BillingConfigError("A live Stripe key is configured but live payments haven't been approved.");
  }
  if (!key.startsWith("sk_test_") && !key.startsWith("sk_live_") && !key.startsWith("rk_")) {
    throw new BillingConfigError("STRIPE_SECRET_KEY doesn't look like a Stripe secret key.");
  }
  client ??= new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000 });
  return client;
}

/** Stripe price for each plan, from the environment. The browser only ever sends a plan id. */
export function priceIdFor(plan: PlanId): string | undefined {
  if (plan === "designer") return process.env.STRIPE_PRICE_DESIGNER || undefined;
  if (plan === "team") return process.env.STRIPE_PRICE_TEAM || undefined;
  return undefined;
}

export function planForPriceId(priceId: string | null | undefined): PlanId | undefined {
  if (!priceId) return undefined;
  if (priceId === process.env.STRIPE_PRICE_DESIGNER) return "designer";
  if (priceId === process.env.STRIPE_PRICE_TEAM) return "team";
  return undefined;
}
