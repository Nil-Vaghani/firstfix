const requiredEnvVars = ["DATABASE_URL", "NEXTAUTH_SECRET"] as const;
const productionRequiredEnvVars = [
  "DIRECT_DATABASE_URL",
  "NEXT_PUBLIC_APP_URL",
] as const;

export function isProduction(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.NODE_ENV === "production" || env.VERCEL_ENV === "production";
}

/**
 * Whether public registration is unconditionally open without checking org count.
 * Default: false in production (first-org bootstrap still allowed when orgCount === 0),
 * true in non-production unless explicitly disabled via ALLOW_PUBLIC_REGISTRATION=false.
 */
export function isPublicRegistrationUnconditionallyOpen(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const flag = env.ALLOW_PUBLIC_REGISTRATION?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return !isProduction(env);
}

export function isPublicRegistrationAllowed(
  organizationCount: number,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (isPublicRegistrationUnconditionallyOpen(env)) return true;
  return organizationCount === 0;
}

export function validateEnv(): void {
  if (typeof window !== "undefined") {
    return;
  }

  const varsToCheck: readonly string[] = isProduction()
    ? [...requiredEnvVars, ...productionRequiredEnvVars]
    : requiredEnvVars;

  const missingVars = varsToCheck.filter((name) => {
    const value = process.env[name];
    return !value || value.trim() === "";
  });

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(", ")}`,
    );
  }
}
