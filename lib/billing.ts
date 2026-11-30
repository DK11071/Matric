import { NotConnectedError } from "@/lib/integrations";
import type { User } from "@/lib/auth";
import type { Plan } from "@/lib/plans";

/**
 * Stripe integration: create a Checkout Session for the plan's price and
 * return its URL. Plan changes should be confirmed by the Stripe webhook,
 * not by the redirect back to Matric.
 */
export async function createCheckoutSession(_user: User, _plan: Plan): Promise<{ url: string }> {
  throw new NotConnectedError("payments");
}
