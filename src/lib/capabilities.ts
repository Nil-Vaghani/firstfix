import { isDemoMode } from "./demo-seed";

/**
 * Non-secret runtime capability flags for /api/health readiness diagnostics.
 * Exposes booleans only so deployment misconfigurations (missing R2, Resend,
 * contact email, or cron secret) surface cleanly without revealing secrets.
 */
export interface SystemCapabilities {
  storageConfigured: boolean;
  emailConfigured: boolean;
  contactConfigured: boolean;
  cronConfigured: boolean;
  demoMode: boolean;
}

export function getSystemCapabilities(
  env: Record<string, string | undefined> = process.env,
): SystemCapabilities {
  const hasEndpoint = Boolean(env.S3_ENDPOINT?.trim() || env.R2_ACCOUNT_ID?.trim());
  const hasAccessKey = Boolean(env.S3_ACCESS_KEY_ID?.trim() || env.R2_ACCESS_KEY_ID?.trim());
  const hasSecretKey = Boolean(env.S3_SECRET_ACCESS_KEY?.trim() || env.R2_SECRET_ACCESS_KEY?.trim());
  const hasBucket = Boolean(env.S3_BUCKET_NAME?.trim() || env.R2_BUCKET_NAME?.trim());

  return {
    storageConfigured: Boolean(hasEndpoint && hasAccessKey && hasSecretKey && hasBucket),
    emailConfigured: Boolean(env.RESEND_API_KEY?.trim()),
    contactConfigured: Boolean(env.NEXT_PUBLIC_CONTACT_EMAIL?.trim()),
    cronConfigured: Boolean((env.VERCEL_CRON_SECRET || env.CRON_SECRET)?.trim()),
    demoMode: isDemoMode(env),
  };
}
