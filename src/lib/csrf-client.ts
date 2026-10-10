"use client";

/**
 * Client-side CSRF helpers for same-origin fetch calls and server actions.
 *
 * The token lives in the readable `firstfix_csrf` cookie (double-submit
 * pattern, see src/lib/csrf.ts). For fetch calls, echo it as the
 * `X-CSRF-Token` header. For server actions (which cannot set headers),
 * pass the token string as an explicit argument.
 */

export const CSRF_COOKIE_NAME = "firstfix_csrf";
export const CSRF_HEADER_NAME = "X-CSRF-Token";

export function getCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === CSRF_COOKIE_NAME) {
      const value = rest.join("=").trim();
      return value || null;
    }
  }
  return null;
}

/**
 * Return the current token, bootstrapping it via GET /api/csrf when the
 * cookie is absent (e.g. first visit). Returns null only when issuance
 * itself fails — callers should surface an error, not send the request
 * without a token.
 */
export async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCsrfCookie();
  if (existing) return existing;
  try {
    const res = await fetch("/api/csrf", { method: "GET", credentials: "same-origin" });
    if (!res.ok) return null;
    const data = (await res.json()) as { csrfToken?: string };
    return typeof data.csrfToken === "string" ? data.csrfToken : getCsrfCookie();
  } catch {
    return null;
  }
}

/** Headers object for authenticated fetch mutations. */
export async function csrfHeaders(): Promise<Record<string, string>> {
  const token = await ensureCsrfToken();
  if (!token) throw new Error("Could not obtain CSRF token");
  return { [CSRF_HEADER_NAME]: token };
}
