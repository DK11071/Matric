import { errorResponse, handleRouteError } from "@/lib/api";
import { BillingError } from "@/lib/billing";
import { BillingConfigError } from "@/lib/stripe";

/** Maps billing failures to user-facing JSON errors. */
export function billingErrorResponse(error: unknown) {
  if (error instanceof BillingError) return errorResponse(error.status, error.message);
  if (error instanceof BillingConfigError) {
    console.error(error.message);
    return errorResponse(503, "Billing isn't configured correctly. Please try again later.");
  }
  return handleRouteError(error);
}
