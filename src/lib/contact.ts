import { logger } from "./logger";

/**
 * Shared contact email helper.
 *
 * Sourced strictly from NEXT_PUBLIC_CONTACT_EMAIL without hardcoded fallbacks.
 * When unset, contact links and pilot mailto forms are conditionally hidden.
 */
let hasWarned = false;

export function getContactEmail(): string | null {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  if (!email) {
    if (!hasWarned && typeof window === "undefined") {
      logger.warn("contact.email_unset", {
        message: "[FirstFix] NEXT_PUBLIC_CONTACT_EMAIL is unset; contact and pilot mailto links are disabled.",
      });
      hasWarned = true;
    }
    return null;
  }
  return email;
}

export function resetContactWarnState(): void {
  hasWarned = false;
}
