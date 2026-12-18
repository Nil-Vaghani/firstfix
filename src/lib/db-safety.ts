/**
 * Production database safety guard for destructive database workflows
 * (`prisma db seed`, `prisma migrate reset`, `prisma db push`).
 *
 * The demo seed (`prisma/seed.ts`) starts by deleting every row in every
 * table. Without a guard, a single `DATABASE_URL` pointing at production (or
 * a copy-paste of the Preview URL) turns `npm run db:seed` / `db:reset` into
 * a production wipe followed by inserting publicly documented demo
 * credentials. This module is the single fail-closed decision point:
 *
 * - Vercel production (`VERCEL_ENV === "production"`) is NEVER a valid
 *   seed/reset/push target, even with an explicit opt-in flag.
 * - Local/disposable targets (`localhost`, `127.0.0.1`, `[::1]`, `file:`,
 *   `.local` hostnames) are allowed without friction.
 * - Anything else (Neon branches, including Preview) requires the explicit
 *   opt-in `ALLOW_DEMO_SEED=true`, set only in that environment — never in
 *   production. Operators must still verify the target with
 *   `SELECT current_database(), inet_server_addr();` before opting in.
 * - A missing `DATABASE_URL` is denied (fail closed, no guessing).
 *
 * Pure function of its input — no database access, no secrets in output
 * (reasons describe the decision, never connection strings).
 */

import { isProduction } from "./env";

export interface DbTargetEnv {
  DATABASE_URL?: string;
  ALLOW_DEMO_SEED?: string;
  VERCEL_ENV?: string;
  NODE_ENV?: string;
}

export interface DbSafetyVerdict {
  allowed: boolean;
  reason: string;
}

const LOCAL_MARKERS = ["localhost", "127.0.0.1", "[::1]", ".local", "file:"];

export function isLocalDatabaseUrl(url: string): boolean {
  const normalized = url.trim().toLowerCase();
  return LOCAL_MARKERS.some((marker) => normalized.includes(marker));
}

export function seedTargetVerdict(env: DbTargetEnv): DbSafetyVerdict {
  // Hard production block first: any production deployment (Vercel or
  // self-hosted NODE_ENV=production) can never be a seed/reset/push target,
  // regardless of any other flag.
  if (isProduction(env as Record<string, string | undefined>)) {
    return {
      allowed: false,
      reason:
        "Refusing: production environment detected. Demo seeding, migrate reset and db push " +
        "are never allowed against a production deployment.",
    };
  }

  const databaseUrl = (env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) {
    return {
      allowed: false,
      reason: "Refusing: DATABASE_URL is missing. Set it to a local or disposable database first.",
    };
  }

  // Explicit operator opt-in for disposable non-local targets (e.g. a Neon
  // Preview branch). Scoped per environment; must never be set in production.
  if (env.ALLOW_DEMO_SEED === "true") {
    return {
      allowed: true,
      reason:
        "Allowed via explicit ALLOW_DEMO_SEED=true. Only set this for disposable " +
        "databases after verifying the target (SELECT current_database(), inet_server_addr()).",
    };
  }

  if (isLocalDatabaseUrl(databaseUrl)) {
    return {
      allowed: true,
      reason: "Allowed: DATABASE_URL targets a local/disposable database.",
    };
  }

  return {
    allowed: false,
    reason:
      "Refusing: DATABASE_URL does not look like a local database and " +
      "ALLOW_DEMO_SEED is not 'true'. Set ALLOW_DEMO_SEED=true only for a " +
      "verified disposable database (never production).",
  };
}

/**
 * Throw when the current process environment is not a safe destructive-DB
 * target. Used at the top of `prisma/seed.ts` (before any delete) and by
 * `scripts/db-guard.ts` (before reset/push). The error message contains no
 * connection details.
 */
export function assertSafeDbTarget(
  env: Record<string, string | undefined> = process.env,
  operation = "seed",
): void {
  const verdict = seedTargetVerdict({
    DATABASE_URL: env.DATABASE_URL,
    ALLOW_DEMO_SEED: env.ALLOW_DEMO_SEED,
    VERCEL_ENV: env.VERCEL_ENV,
    NODE_ENV: env.NODE_ENV,
  });
  if (!verdict.allowed) {
    throw new Error(`[db-safety] Unsafe "${operation}" target. ${verdict.reason}`);
  }
}
