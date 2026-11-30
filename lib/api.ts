import { NextResponse } from "next/server";
import { getAuthState, type User } from "@/lib/auth";
import { NotConnectedError, notConnectedMessage } from "@/lib/integrations";

export function errorResponse(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Resolves the signed-in user for an API route, or the response to send instead. */
export async function userOrError(): Promise<{ user: User } | { response: NextResponse }> {
  const state = await getAuthState();
  if (state.status === "not-connected") {
    return { response: errorResponse(503, notConnectedMessage("auth"), { integration: "auth" }) };
  }
  if (state.status === "signed-out") {
    return { response: errorResponse(401, "Log in to continue.") };
  }
  return { user: state.user };
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export function handleRouteError(error: unknown) {
  if (error instanceof NotConnectedError) {
    return errorResponse(503, error.userMessage, { integration: error.integration });
  }
  console.error(error);
  return errorResponse(500, "Something went wrong. Please try again.");
}
