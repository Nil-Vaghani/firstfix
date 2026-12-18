import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { logger } from "./logger";

const BCRYPT_COST = 12;
export const MAX_PASSWORD_LENGTH = 128;
const HIBP_TIMEOUT_MS = 2000;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function validatePasswordStrength(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (password.length < 10) {
    errors.push("Password must be at least 10 characters long");
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    errors.push(`Password must be at most ${MAX_PASSWORD_LENGTH} characters long`);
  }
  if (!/[A-Z]/.test(password)) {
    errors.push("Password must contain at least one uppercase letter");
  }
  if (!/[a-z]/.test(password)) {
    errors.push("Password must contain at least one lowercase letter");
  }
  if (!/[0-9]/.test(password)) {
    errors.push("Password must contain at least one number");
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push("Password must contain at least one special character");
  }

  return { valid: errors.length === 0, errors };
}

export function isHibpCheckEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const flag = env.ENABLE_HIBP_CHECK?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return env.NODE_ENV !== "test";
}

/**
 * Privacy-preserving k-anonymity breached-password check via HaveIBeenPwned.
 * Computes SHA-1 locally and transmits ONLY the 5-char hex prefix.
 * Strictly fail-open on network errors or timeouts so legitimate signups are never blocked.
 */
export async function isPasswordBreached(password: string): Promise<boolean> {
  if (!isHibpCheckEnabled()) {
    return false;
  }

  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(HIBP_TIMEOUT_MS),
    });
    if (!res.ok) {
      logger.warn("password.hibp_http_error", { status: res.status });
      return false;
    }
    const body = await res.text();
    for (const line of body.split(/\r?\n/)) {
      const [hashSuffix, countRaw] = line.split(":");
      if (hashSuffix?.trim().toUpperCase() === suffix && Number(countRaw) > 0) {
        return true;
      }
    }
    return false;
  } catch (error) {
    logger.warn("password.hibp_unavailable", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return false;
  }
}
