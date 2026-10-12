const requiredEnvVars = ["DATABASE_URL", "NEXTAUTH_SECRET"] as const;

export function validateEnv(): void {
  if (typeof window !== "undefined") {
    return;
  }

  const missingVars = requiredEnvVars.filter((name) => {
    const value = process.env[name];
    return !value || value.trim() === "";
  });

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(", ")}`,
    );
  }
}
