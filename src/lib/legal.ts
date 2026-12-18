export interface LegalConfig {
  entityName: string | null;
  address: string | null;
  legalEmail: string | null;
  privacyEmail: string | null;
}

export function getLegalConfig(
  env: Record<string, string | undefined> = process.env,
): LegalConfig {
  const contactFallback = env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;
  return {
    entityName: env.NEXT_PUBLIC_LEGAL_ENTITY_NAME?.trim() || null,
    address: env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim() || null,
    legalEmail: env.NEXT_PUBLIC_LEGAL_EMAIL?.trim() || contactFallback,
    privacyEmail: env.NEXT_PUBLIC_PRIVACY_EMAIL?.trim() || contactFallback,
  };
}
