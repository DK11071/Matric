import { effectivePlan, type User } from "@/lib/auth";
import type { Analysis } from "@/lib/analysis/schema";
import { pool } from "@/lib/db";
import { estimateCostUsd, LIMITS, monthlyLimit } from "@/lib/limits";
import { getPlan } from "@/lib/plans";
import type { SelectionInput, SelectionStatus, SelectionSummary } from "@/lib/selection-input";

// Every query below is scoped to the signed-in user's id.

export type Project = {
  id: string;
  title: string;
  status: SelectionStatus;
  input: SelectionInput;
  analysis: Analysis | null;
  error: string | null;
  model: string | null;
  createdAt: string;
  completedAt: string | null;
};

type ProjectRow = {
  id: string;
  title: string;
  brief: string;
  inputs: { details?: SelectionInput["details"]; desiredProperties?: SelectionInput["desiredProperties"] };
  status: SelectionStatus;
  result: Analysis | null;
  error: string | null;
  model: string | null;
  started_at: Date | null;
  created_at: Date;
  completed_at: Date | null;
};

function toProject(row: ProjectRow): Project {
  const stale =
    row.status === "running" &&
    (!row.started_at || Date.now() - row.started_at.getTime() > LIMITS.staleRunMinutes * 60_000);
  return {
    id: row.id,
    title: row.title,
    status: stale ? "failed" : row.status,
    input: {
      title: row.title,
      brief: row.brief,
      details: row.inputs.details ?? {},
      desiredProperties: row.inputs.desiredProperties ?? [],
    },
    analysis: row.result,
    error: stale ? "The analysis didn't finish. Run it again." : row.error,
    model: row.model,
    createdAt: row.created_at.toISOString(),
    completedAt: row.completed_at?.toISOString() ?? null,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listSelections(user: User): Promise<SelectionSummary[]> {
  const { rows } = await pool.query<ProjectRow>(
    `SELECT * FROM selection_project WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
    [user.id],
  );
  return rows.map(toProject).map((p) => ({ id: p.id, title: p.title, status: p.status, createdAt: p.createdAt }));
}

/** Returns the project only if it belongs to the user. */
export async function getProject(user: User, id: string): Promise<Project | null> {
  if (!UUID.test(id)) return null;
  const { rows } = await pool.query<ProjectRow>(`SELECT * FROM selection_project WHERE id = $1 AND user_id = $2`, [
    id,
    user.id,
  ]);
  return rows[0] ? toProject(rows[0]) : null;
}

export class LimitError extends Error {
  readonly status = 429;
}

export type Usage = {
  /** Analyses started this calendar month (UTC). */
  month: number;
  monthlyLimit: number;
  /** Demo account only: analyses started today (UTC) by anyone using it. */
  today?: number;
  dailyLimit?: number;
};

const USAGE_SQL = `SELECT
   count(*) FILTER (WHERE status = 'running' AND started_at > now() - make_interval(mins => $2))::int AS running,
   count(*) FILTER (WHERE started_at > now() - make_interval(mins => $3))::int AS burst,
   count(*) FILTER (WHERE started_at >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')::int AS month,
   count(*) FILTER (WHERE started_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')::int AS today
 FROM selection_project WHERE user_id = $1`;

type UsageRow = { running: number; burst: number; month: number; today: number };

/** Counts runs started, including failed ones, so retries can't be used to exceed the allowance. */
export async function getUsage(user: User): Promise<Usage> {
  const { rows } = await pool.query<UsageRow>(USAGE_SQL, [user.id, LIMITS.staleRunMinutes, LIMITS.burst.minutes]);
  const usage: Usage = { month: rows[0].month, monthlyLimit: monthlyLimit(effectivePlan(user)) };
  if (user.isDemo) Object.assign(usage, { today: rows[0].today, dailyLimit: LIMITS.demoDaily });
  return usage;
}

/**
 * Checks the user's limits and marks a run as started, atomically per user.
 * Creates a project when projectId is omitted; otherwise restarts that project.
 */
export async function startRun(user: User, input: SelectionInput, projectId?: string): Promise<string> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serialises concurrent requests from the same user.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [user.id]);

    const { rows } = await client.query<UsageRow>(USAGE_SQL, [user.id, LIMITS.staleRunMinutes, LIMITS.burst.minutes]);
    const usage = rows[0];
    const plan = effectivePlan(user);
    const monthly = monthlyLimit(plan);
    if (usage.running > 0) throw new LimitError("An analysis is already running. Wait for it to finish.");
    if (user.isDemo && usage.today >= LIMITS.demoDaily) {
      throw new LimitError(
        `The shared demo account is limited to ${LIMITS.demoDaily} analyses a day, and today's are used up. Create a free account to keep going.`,
      );
    }
    if (usage.burst >= LIMITS.burst.count) {
      throw new LimitError(`You can run ${LIMITS.burst.count} analyses every ${LIMITS.burst.minutes} minutes. Try again shortly.`);
    }
    if (usage.month >= monthly) {
      throw new LimitError(
        plan === "student"
          ? `The Student plan includes ${monthly} analyses a month, and you've used them. Upgrade to Designer for more.`
          : `Your ${getPlan(plan)?.name ?? ""} plan includes ${monthly} analyses a month, and you've used them.`,
      );
    }

    const inputs = JSON.stringify({ details: input.details, desiredProperties: input.desiredProperties });
    let id: string;
    if (projectId) {
      const updated = await client.query<{ id: string }>(
        `UPDATE selection_project
         SET status = 'running', error = NULL, started_at = now(), updated_at = now()
         WHERE id = $1 AND user_id = $2 RETURNING id`,
        [projectId, user.id],
      );
      if (!updated.rows[0]) throw new Error("Project not found.");
      id = updated.rows[0].id;
    } else {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO selection_project (user_id, title, brief, inputs, status, started_at)
         VALUES ($1, $2, $3, $4, 'running', now()) RETURNING id`,
        [user.id, input.title || "Untitled analysis", input.brief, inputs],
      );
      id = inserted.rows[0].id;
    }
    await client.query("COMMIT");
    return id;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function completeRun(
  user: User,
  id: string,
  result: { analysis: Analysis; model: string; usage: { inputTokens: number; outputTokens: number }; keepTitle: boolean },
): Promise<void> {
  await pool.query(
    `UPDATE selection_project
     SET status = 'complete', result = $3, model = $4, usage = $5, cost_usd = $8, error = NULL,
         title = CASE WHEN $6 THEN title ELSE $7 END,
         completed_at = now(), updated_at = now()
     WHERE id = $1 AND user_id = $2`,
    [
      id,
      user.id,
      JSON.stringify(result.analysis),
      result.model,
      JSON.stringify(result.usage),
      result.keepTitle,
      result.analysis.title.slice(0, 120),
      estimateCostUsd(result.model, result.usage),
    ],
  );
}

export async function failRun(user: User, id: string, message: string): Promise<void> {
  await pool.query(
    `UPDATE selection_project SET status = 'failed', error = $3, updated_at = now() WHERE id = $1 AND user_id = $2`,
    [id, user.id, message],
  );
}

export async function renameProject(user: User, id: string, title: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const { rowCount } = await pool.query(
    `UPDATE selection_project SET title = $3, updated_at = now() WHERE id = $1 AND user_id = $2`,
    [id, user.id, title],
  );
  return rowCount === 1;
}

export async function deleteProject(user: User, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const { rowCount } = await pool.query(`DELETE FROM selection_project WHERE id = $1 AND user_id = $2`, [id, user.id]);
  return rowCount === 1;
}
