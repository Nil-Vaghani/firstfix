/**
 * Pre-flight guard for destructive npm database scripts.
 *
 * Usage: `tsx scripts/db-guard.ts <seed|reset|push>`
 *
 * Exits non-zero (blocking the chained prisma command via `&&`) unless the
 * current environment is a safe destructive-DB target per
 * `src/lib/db-safety.ts`. Prints no connection strings — only the decision.
 */
import { assertSafeDbTarget } from "../src/lib/db-safety";

const operation = process.argv[2] ?? "seed";

try {
  assertSafeDbTarget(process.env, operation);
  console.log(`[db-guard] "${operation}" target check passed.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
