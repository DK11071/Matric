/**
 * API usage and estimated Anthropic cost, aggregated by day, model and plan.
 * Prints no user identifiers. Usage: npm run usage:report [days, default 30]
 */
import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";

loadEnvConfig(process.cwd());

async function main() {
  const days = Math.max(1, Math.min(365, Number.parseInt(process.argv[2] ?? "30", 10) || 30));
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set.");
  const pool = new Pool({ connectionString, max: 1 });
  try {
    const { rows } = await pool.query(
      `SELECT to_char(date_trunc('day', p.completed_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
              coalesce(p.model, 'unknown') AS model,
              CASE WHEN s.status IN ('active', 'trialing', 'past_due') THEN coalesce(s.plan, 'student') ELSE 'student' END AS plan,
              count(*)::int AS analyses,
              sum((p.usage->>'inputTokens')::bigint)::bigint AS input_tokens,
              sum((p.usage->>'outputTokens')::bigint)::bigint AS output_tokens,
              round(sum(coalesce(p.cost_usd, 0))::numeric, 2) AS est_cost_usd
       FROM selection_project p LEFT JOIN subscription s ON s.user_id = p.user_id
       WHERE p.status = 'complete' AND p.completed_at > now() - make_interval(days => $1)
       GROUP BY 1, 2, 3 ORDER BY 1 DESC, 2, 3`,
      [days],
    );
    const failed = await pool.query(
      `SELECT count(*)::int AS failed FROM selection_project
       WHERE status = 'failed' AND started_at > now() - make_interval(days => $1)`,
      [days],
    );
    console.log(`Completed analyses, last ${days} days (estimated from list prices; not an invoice):`);
    console.table(rows);
    const total = rows.reduce((sum, r) => sum + Number(r.est_cost_usd), 0);
    console.log(`Total estimated cost: $${total.toFixed(2)} · failed runs (no cost recorded): ${failed.rows[0].failed}`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`usage:report failed: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
