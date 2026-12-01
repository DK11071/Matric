import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, readJson, userOrError } from "@/lib/api";
import { executeRun } from "@/lib/analysis/execute";
import { validateSelectionInput } from "@/lib/selection-input";

// An analysis can take a minute or two.
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await userOrError();
  if ("response" in auth) return auth.response;

  const parsed = validateSelectionInput(await readJson(request));
  if (!parsed.ok) return errorResponse(400, "Check the highlighted fields.", { fields: parsed.errors });

  try {
    const outcome = await executeRun(auth.user, parsed.value);
    if (!outcome.ok) return errorResponse(outcome.status, outcome.error, { id: outcome.id });
    return NextResponse.json({ id: outcome.id }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
