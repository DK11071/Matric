import { NextResponse } from "next/server";
import { userOrError } from "@/lib/api";
import { createPortalSession } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing-routes";

/** Opens the Stripe customer portal for the signed-in user's own billing account. */
export async function POST(request: Request) {
  const auth = await userOrError();
  if ("response" in auth) return auth.response;
  try {
    return NextResponse.json(await createPortalSession(auth.user, request));
  } catch (error) {
    return billingErrorResponse(error);
  }
}
