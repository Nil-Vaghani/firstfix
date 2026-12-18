/**
 * Internationalization & Localization (i18n) foundation for FirstFix.
 *
 * Provides typed German & English helpers for domain models, error messages,
 * field installer workflows, and status badges.
 */

export type Locale = "en" | "de";

export function getDefaultLocale(
  env: Record<string, string | undefined> = process.env,
): Locale {
  return env.NEXT_PUBLIC_LOCALE?.trim().toLowerCase() === "de" ? "de" : "en";
}

export * from "./de";
export * from "./shell-copy";
export * from "./error-copy";
