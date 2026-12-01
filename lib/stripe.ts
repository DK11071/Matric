import Stripe from "stripe";
import { NotConnectedError } from "@/lib/integrations";
import type { PlanId } from "@/lib/plans";

/**
 * Server-only Stripe access. Live keys (standard sk_live_ or restricted rk_live_)
 * are refused unless live payments have been explicitly approved with
 * STRIPE_LIVE_PAYMENTS_APPROVED=true.
 */
let client: Stripe | undefined;

export class BillingConfigError extends Error {}

const KEY_FORMAT = /^(sk|rk)_(test|live)_[A-Za-z0-9]+$/;

export function isLiveKey(key: string): boolean {
  return /^(sk|rk)_live_/.test(key);
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_DESIGNER);
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new NotConnectedError("payments");
  if (!KEY_FORMAT.test(key)) {
    throw new BillingConfigError("STRIPE_SECRET_KEY doesn't look like a Stripe secret or restricted key.");
  }
  if (isLiveKey(key) && process.env.STRIPE_LIVE_PAYMENTS_APPROVED !== "true") {
    throw new BillingConfigError("A live Stripe key is configured but live payments haven't been approved.");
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
