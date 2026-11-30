import { Pool } from "pg";

/**
 * One connection pool per server instance. DATABASE_URL is Neon's pooled
 * connection string, set by the Vercel–Neon integration (and .env.local locally).
 */
const globalForDb = globalThis as unknown as { matricPool?: Pool };

export const pool: Pool = globalForDb.matricPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
if (process.env.NODE_ENV !== "production") globalForDb.matricPool = pool;

export function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
}
