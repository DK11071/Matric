/**
 * Brings the database schema up to date, then makes sure the demo account exists.
 * Runs before every build (`npm run build`), so each Vercel deployment migrates
 * the Neon branch it is connected to: production, or that preview's own branch.
 *
 * Usage: npm run db:migrate
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { getMigrations } from "better-auth/db/migration";
import { hashPassword } from "better-auth/crypto";
import { Pool } from "pg";
import { authOptions } from "../lib/auth-options";

loadEnvConfig(process.cwd());

const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");

async function runAppMigrations(pool: Pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS matric_migration (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const { rows } = await pool.query<{ name: string }>("SELECT name FROM matric_migration");
  const applied = new Set(rows.map((row) => row.name));
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO matric_migration (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`  applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    } finally {
      client.release();
    }
  }
}

/**
 * The assignment's demo account: verified email, full paid access. Its password
 * comes from DEMO_ACCOUNT_PASSWORD and is re-applied on every run, so it always
 * matches the environment.
 */
async function ensureDemoAccount(pool: Pool) {
  const email = (process.env.DEMO_ACCOUNT_EMAIL || "demo@demo.com").toLowerCase();
  const password = process.env.DEMO_ACCOUNT_PASSWORD;
  if (!password) {
    console.log("  DEMO_ACCOUNT_PASSWORD not set, skipping demo account");
    return;
  }

  const hash = await hashPassword(password);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query<{ id: string }>('SELECT id FROM "user" WHERE email = $1', [email]);
    let userId = existing.rows[0]?.id;

    if (!userId) {
      userId = crypto.randomUUID();
      await client.query(
        `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
         VALUES ($1, 'Demo Account', $2, true, now(), now())`,
        [userId, email],
      );
    } else {
      await client.query('UPDATE "user" SET "emailVerified" = true, "updatedAt" = now() WHERE id = $1', [userId]);
    }

    const updated = await client.query(
      `UPDATE account SET password = $2, "updatedAt" = now() WHERE "userId" = $1 AND "providerId" = 'credential'`,
      [userId, hash],
    );
    if (updated.rowCount === 0) {
      await client.query(
        `INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
         VALUES ($1, $2, 'credential', $2, $3, now(), now())`,
        [crypto.randomUUID(), userId, hash],
      );
    }

    await client.query(
      `INSERT INTO subscription (user_id, plan, status) VALUES ($1, 'team', 'active')
       ON CONFLICT (user_id) DO UPDATE SET plan = 'team', status = 'active', updated_at = now()`,
      [userId],
    );
    await client.query("COMMIT");
    console.log(`  demo account ready (${email}, Team plan)`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  // Schema changes go over a direct connection, not through the pooler.
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connectionString) {
    if (process.env.VERCEL) throw new Error("DATABASE_URL is not set for this Vercel environment.");
    console.warn("db:migrate: DATABASE_URL is not set, skipping migrations.");
    return;
  }

  const pool = new Pool({ connectionString, max: 1 });
  try {
    console.log("db:migrate: Better Auth tables");
    const { runMigrations, toBeCreated, toBeAdded } = await getMigrations(authOptions(pool));
    if (toBeCreated.length || toBeAdded.length) await runMigrations();

    console.log("db:migrate: Matric tables");
    await runAppMigrations(pool);

    console.log("db:migrate: demo account");
    await ensureDemoAccount(pool);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`db:migrate failed: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
