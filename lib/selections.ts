import type { User } from "@/lib/auth";
import { pool } from "@/lib/db";
import { NotConnectedError } from "@/lib/integrations";
import type { SelectionInput, SelectionResult, SelectionSummary } from "@/lib/selection-input";

// Every query below is scoped to the signed-in user's id.

export async function listSelections(user: User): Promise<SelectionSummary[]> {
  const { rows } = await pool.query<{ id: string; title: string; status: SelectionSummary["status"]; created_at: Date }>(
    `SELECT id, title, status, created_at FROM selection_project
     WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [user.id],
  );
  return rows.map((row) => ({ id: row.id, title: row.title, status: row.status, createdAt: row.created_at.toISOString() }));
}

/** Saves the brief as a draft project owned by the user. */
export async function saveSelectionDraft(input: SelectionInput, user: User): Promise<SelectionSummary> {
  const { rows } = await pool.query<{ id: string; created_at: Date }>(
    `INSERT INTO selection_project (user_id, title, brief, priorities, process, quantity)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, created_at`,
    [user.id, input.title, input.brief, input.priorities, input.process, input.quantity],
  );
  return { id: rows[0].id, title: input.title, status: "draft", createdAt: rows[0].created_at.toISOString() };
}

/**
 * AI integration: call the model from here (server only, key from the
 * environment), validate its output against SelectionResult, and store it in
 * selection_project.result for this user's project.
 */
export async function runSelection(_projectId: string, _input: SelectionInput, _user: User): Promise<SelectionResult> {
  throw new NotConnectedError("ai");
}
