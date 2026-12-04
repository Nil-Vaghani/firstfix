const requiredEnvVars = ["DATABASE_URL", "NEXTAUTH_SECRET"] as const;
const productionRequiredEnvVars = [
  "DIRECT_DATABASE_URL",
  "NEXT_PUBLIC_APP_URL",
] as const;

export function validateEnv(): void {
  if (typeof window !== "undefined") {
    return;
  }

  const varsToCheck: readonly string[] =
    process.env.VERCEL_ENV === "production"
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
