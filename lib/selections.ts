import { NotConnectedError } from "@/lib/integrations";
import type { User } from "@/lib/auth";
import type { SelectionInput, SelectionResult, SelectionSummary } from "@/lib/selection-input";

/**
 * AI integration: call the model from here (server only, key from the
 * environment), validate its output against SelectionResult, and save it
 * to Neon for the user.
 */
export async function runSelection(_input: SelectionInput, _user: User): Promise<SelectionResult> {
  throw new NotConnectedError("ai");
}

/** Neon integration: load the user's saved selections, newest first. */
export async function listSelections(_user: User): Promise<SelectionSummary[]> {
  throw new NotConnectedError("auth");
}
