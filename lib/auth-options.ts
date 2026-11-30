import type { BetterAuthOptions } from "better-auth";
import type { Pool } from "pg";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/forms";

/**
 * Better Auth settings shared by the app and the migration script, so both
 * agree on the database schema. Imports nothing from Next.js.
 */
export function authOptions(database: Pool): BetterAuthOptions {
  return {
    database,
    emailAndPassword: {
      enabled: true,
      // No email provider is set up, so accounts are usable straight away.
      requireEmailVerification: false,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      autoSignIn: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
  };
}
