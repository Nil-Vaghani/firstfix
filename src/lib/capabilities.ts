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
  return {
    storageConfigured: Boolean(
      env.R2_ACCOUNT_ID?.trim() &&
        env.R2_ACCESS_KEY_ID?.trim() &&
        env.R2_SECRET_ACCESS_KEY?.trim() &&
        env.R2_BUCKET_NAME?.trim(),
    ),
    emailConfigured: Boolean(env.RESEND_API_KEY?.trim()),
    contactConfigured: Boolean(env.NEXT_PUBLIC_CONTACT_EMAIL?.trim()),
    cronConfigured: Boolean((env.VERCEL_CRON_SECRET || env.CRON_SECRET)?.trim()),
    demoMode:
      env.VERCEL_ENV !== "production" &&
      (env.DEMO_MODE === "true" || env.NEXT_PUBLIC_DEMO_MODE === "true"),
  };
}
