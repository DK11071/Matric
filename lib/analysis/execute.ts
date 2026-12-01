import type { User } from "@/lib/auth";
import { AnalysisError, runAnalysis } from "@/lib/analysis/run";
import { NotConnectedError } from "@/lib/integrations";
import type { SelectionInput } from "@/lib/selection-input";
import { completeRun, failRun, LimitError, startRun } from "@/lib/selections";

export type RunOutcome =
  | { ok: true; id: string }
  | { ok: false; status: number; error: string; id?: string };

/** Starts (or restarts) a project, runs the analysis, and stores the outcome against the user. */
export async function executeRun(user: User, input: SelectionInput, projectId?: string): Promise<RunOutcome> {
  // Don't create a project or use up the user's limits when the AI isn't configured.
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, status: 503, error: new NotConnectedError("ai").userMessage, id: projectId };
  }

  let id: string;
  try {
    id = await startRun(user, input, projectId);
  } catch (error) {
    if (error instanceof LimitError) return { ok: false, status: 429, error: error.message };
    throw error;
  }

  try {
    const run = await runAnalysis(input);
    await completeRun(user, id, { ...run, keepTitle: Boolean(input.title.trim()) && input.title !== "Untitled analysis" });
    return { ok: true, id };
  } catch (error) {
    let status = 500;
    let message = "Something went wrong while analysing. Please try again.";
    if (error instanceof AnalysisError) {
      status = error.status;
      message = error.message;
    } else if (error instanceof NotConnectedError) {
      status = 503;
      message = error.userMessage;
    } else {
      console.error("Analysis run failed:", error);
    }
    await failRun(user, id, message);
    return { ok: false, status, error: message, id };
  }
}
