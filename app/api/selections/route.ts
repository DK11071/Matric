import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, readJson, userOrError } from "@/lib/api";
import { NotConnectedError } from "@/lib/integrations";
import { validateSelectionInput } from "@/lib/selection-input";
import { runSelection, saveSelectionDraft } from "@/lib/selections";

export async function POST(request: Request) {
  const auth = await userOrError();
  if ("response" in auth) return auth.response;

  const parsed = validateSelectionInput(await readJson(request));
  if (!parsed.ok) return errorResponse(400, "Check the highlighted fields.", { fields: parsed.errors });

  try {
    const project = await saveSelectionDraft(parsed.value, auth.user);
    try {
      const result = await runSelection(project.id, parsed.value, auth.user);
      return NextResponse.json(result, { status: 201 });
    } catch (error) {
      // The brief is saved either way; until AI is connected it stays a draft.
      if (error instanceof NotConnectedError) {
        return NextResponse.json({ ...project, notice: error.userMessage }, { status: 201 });
      }
      throw error;
    }
  } catch (error) {
    return handleRouteError(error);
  }
}
