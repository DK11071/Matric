import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, readJson, userOrError } from "@/lib/api";
import { createCheckoutSession } from "@/lib/billing";
import { getPlan } from "@/lib/plans";

export async function POST(request: Request) {
  const auth = await userOrError();
  if ("response" in auth) return auth.response;

  const body = (await readJson(request)) as { plan?: unknown } | undefined;
  const plan = getPlan(body?.plan);
  if (!plan || !plan.paid) return errorResponse(400, "Choose a paid plan.");

  try {
    const session = await createCheckoutSession(auth.user, plan);
    return NextResponse.json(session);
  } catch (error) {
    return handleRouteError(error);
  }
}
