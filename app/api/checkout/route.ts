import { NextResponse } from "next/server";
import { readJson, userOrError } from "@/lib/api";
import { createCheckoutSession } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing-routes";
import type { PlanId } from "@/lib/plans";

/** Starts Stripe-hosted checkout. The browser sends only a plan id; the price comes from the server. */
export async function POST(request: Request) {
  const auth = await userOrError();
  if ("response" in auth) return auth.response;

  const body = (await readJson(request)) as { plan?: unknown } | undefined;
  try {
    const session = await createCheckoutSession(auth.user, String(body?.plan ?? "") as PlanId, request);
    return NextResponse.json(session);
  } catch (error) {
    return billingErrorResponse(error);
  }
}
