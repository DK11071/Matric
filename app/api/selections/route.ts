import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, readJson, userOrError } from "@/lib/api";
import { validateSelectionInput } from "@/lib/selection-input";
import { runSelection } from "@/lib/selections";

export async function POST(request: Request) {
  const auth = await userOrError();
  if ("response" in auth) return auth.response;

  const parsed = validateSelectionInput(await readJson(request));
  if (!parsed.ok) return errorResponse(400, "Check the highlighted fields.", { fields: parsed.errors });

  try {
    const result = await runSelection(parsed.value, auth.user);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
