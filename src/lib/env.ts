import { z } from "zod";

const requiredEnvVars = ["DATABASE_URL", "NEXTAUTH_SECRET"] as const;
const productionRequiredEnvVars = [
  "DIRECT_DATABASE_URL",
  "NEXT_PUBLIC_APP_URL",
] as const;

const optionalNonEmptyString = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().trim().optional(),
);

const optionalUrlString = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().trim().url().optional(),
);

const optionalPositiveInt = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.coerce.number().int().positive().optional(),
);

const optionalBoolString = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.enum(["true", "false"]).optional(),
);

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  VERCEL_ENV: z.string().trim().optional(),
  NEXT_PHASE: z.string().trim().optional(),

  // Database
  DATABASE_URL: optionalNonEmptyString,
  DIRECT_DATABASE_URL: optionalNonEmptyString,

  // Authentication
  AUTH_SECRET: optionalNonEmptyString,
  NEXTAUTH_SECRET: optionalNonEmptyString,
  NEXTAUTH_URL: optionalUrlString,
  ENABLE_HIBP_CHECK: optionalBoolString,

  // Email
  RESEND_API_KEY: optionalNonEmptyString,
  FROM_EMAIL: optionalNonEmptyString,
  REQUIRE_EMAIL_VERIFICATION: optionalBoolString,
  MAILPIT_SMTP_URL: optionalUrlString,

  // Monitoring
  ERROR_TRACKING_URL: optionalUrlString,
  NEXT_PUBLIC_ERROR_TRACKING_URL: optionalUrlString,

  // Application & Public Config
  NEXT_PUBLIC_APP_URL: optionalUrlString,
  NEXT_PUBLIC_BRAND_NAME: optionalNonEmptyString,
  NEXT_PUBLIC_BRAND_TAGLINE: optionalNonEmptyString,
  NEXT_PUBLIC_BRAND_LOGO_URL: optionalUrlString,
  NEXT_PUBLIC_BRAND_PRIMARY_COLOR: optionalNonEmptyString,
  NEXT_PUBLIC_BRAND_ACCENT_COLOR: optionalNonEmptyString,
  NEXT_PUBLIC_CONTACT_EMAIL: optionalNonEmptyString,
  NEXT_PUBLIC_SHOW_PILOT_CTA: optionalBoolString,
  NEXT_PUBLIC_LEGAL_ENTITY_NAME: optionalNonEmptyString,
  NEXT_PUBLIC_LEGAL_ADDRESS: optionalNonEmptyString,
  NEXT_PUBLIC_LEGAL_EMAIL: optionalNonEmptyString,
  NEXT_PUBLIC_PRIVACY_EMAIL: optionalNonEmptyString,
  ALLOW_PUBLIC_REGISTRATION: optionalBoolString,

  // S3 / R2 Object Storage
  S3_ENDPOINT: optionalUrlString,
  S3_REGION: optionalNonEmptyString,
  S3_ACCESS_KEY_ID: optionalNonEmptyString,
  S3_SECRET_ACCESS_KEY: optionalNonEmptyString,
  S3_BUCKET_NAME: optionalNonEmptyString,
  S3_FORCE_PATH_STYLE: optionalBoolString,
  S3_PUBLIC_HOST: optionalUrlString,
  R2_ACCOUNT_ID: optionalNonEmptyString,
  R2_ACCESS_KEY_ID: optionalNonEmptyString,
  R2_SECRET_ACCESS_KEY: optionalNonEmptyString,
  R2_BUCKET_NAME: optionalNonEmptyString,

  // Demo & Seeding
  ALLOW_DEMO_SEED: optionalBoolString,
  ENABLE_DEMO_MODE: optionalBoolString,
  DEMO_MODE: optionalBoolString,
  NEXT_PUBLIC_DEMO_MODE: optionalBoolString,
  ALLOW_DEMO_IN_PRODUCTION: optionalBoolString,
  DEMO_PASSWORD: optionalNonEmptyString,
  DEMO_OPS_EMAIL: optionalNonEmptyString,
  DEMO_INSTALLER_EMAIL: optionalNonEmptyString,
  DEMO_ADMIN_EMAIL: optionalNonEmptyString,
  DEMO_DOMAIN: optionalNonEmptyString,

  // Rate Limiting, Cleanup & Retention
  REDIS_URL: optionalUrlString,
  RATE_LIMIT_MAX_REQUESTS: optionalPositiveInt,
  PENDING_CLEANUP_MAX_AGE_MS: optionalPositiveInt,
  PHOTO_RETENTION_DAYS: optionalPositiveInt,
  AUDIT_LOG_RETENTION_DAYS: optionalPositiveInt,

  // Observability (OpenTelemetry)
  OTEL_EXPORTER_OTLP_ENDPOINT: optionalUrlString,
  OTEL_SERVICE_NAME: optionalNonEmptyString,

  // Cron & Seed Secrets
  VERCEL_CRON_SECRET: optionalNonEmptyString,
  CRON_SECRET: optionalNonEmptyString,
  SEED_SECRET: optionalNonEmptyString,
});

export type AppEnv = z.infer<typeof envSchema>;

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

/**
 * Whether new sign-ups must verify their email address before signing in.
 * Defaults to `true` when an email provider (RESEND_API_KEY) is configured,
 * and `false` otherwise so self-hosters without email are not locked out.
 */
export function isEmailVerificationRequired(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const flag = env.REQUIRE_EMAIL_VERIFICATION?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return Boolean(env.RESEND_API_KEY?.trim());
}

export function getServerEnv(
  env: Record<string, string | undefined> = process.env,
): AppEnv {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    // Never include raw env/secret values in error messages — field names and issue messages only.
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

export function validateEnv(
  env: Record<string, string | undefined> = process.env,
): AppEnv | void {
  if (typeof window !== "undefined") {
    return;
  }

  // Allow `next build` static page-data collection when runtime secrets are injected later.
  if (env.NEXT_PHASE === "phase-production-build") {
    return;
  }

  const varsToCheck: readonly string[] = isProduction(env)
    ? [...requiredEnvVars, ...productionRequiredEnvVars]
    : requiredEnvVars;

  const missingVars = varsToCheck.filter((name) => {
    const value = env[name];
    return !value || value.trim() === "";
  });

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(", ")}`,
    );
  }

  const validated = getServerEnv(env);

  if (isProduction(env)) {
    const secret = validated.AUTH_SECRET ?? validated.NEXTAUTH_SECRET ?? "";
    if (secret.length < 32) {
      throw new Error(
        "Invalid environment configuration: NEXTAUTH_SECRET must be at least 32 characters in production",
      );
    }
  }

  return validated;
}
