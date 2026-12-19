"use strict";

/**
 * CSRF protection via the double-submit cookie pattern.
 *
 * Flow:
 *  1. Server issues a random token in a readable (non-HttpOnly) cookie
 *     `firstfix_csrf` (SameSite=Strict, Secure in production) — see
 *     GET /api/csrf and the GET handlers that bootstrap it.
 *  2. Same-origin JavaScript reads the cookie and echoes the token in the
 *     `X-CSRF-Token` header (server actions pass it as an argument instead,
 *     since action invocations cannot set headers).
 *  3. Mutations require cookie value === submitted value using a
 *     constant-time comparison. Missing, malformed, or mismatched tokens
 *     are rejected — a missing token NEVER passes.
 *
 * Why this works: a cross-origin attacker can trigger requests that carry
 * the victim's cookies, but cannot read the cookie value (no access to
 * document.cookie cross-origin, and the token is random per issuance), so
 * they cannot produce the matching header/argument.
 *
 * Scope: enforced on cookie-authenticated state-changing endpoints (photo
 * upload-authorize / confirm / delete API routes and the job-mutation
 * server actions). Anonymous or bearer-token-authenticated endpoints
 * (register, password-reset request/confirm, NextAuth's own routes which
 * carry Auth.js built-in CSRF) are intentionally out of scope — see docs
 * in each handler. SameSite=Strict is a complement, not the defense.
 */

import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { problemResponse } from "./errors";

export const CSRF_COOKIE_NAME = "firstfix_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";
/** 24h in seconds — long enough for a workday, short enough to rotate. */
const CSRF_COOKIE_MAX_AGE = 60 * 60 * 24;

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** 32 random bytes as hex (64 chars). */
export function issueCsrfToken(): string {
  // Edge/Node WebCrypto; available in all Next.js runtimes.
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildCsrfSetCookie(token: string): string {
  const parts = [
    `${CSRF_COOKIE_NAME}=${token}`,
    "Path=/",
    `Max-Age=${CSRF_COOKIE_MAX_AGE}`,
    "SameSite=Strict",
  ];
  if (isProduction()) parts.push("Secure");
  return parts.join("; ");
}

/**
 * Issue a fresh token and set it on the response. Returns the token so
 * JSON endpoints (e.g. GET /api/csrf) can also return it in the body.
 */
export function setCsrfCookie(response: NextResponse): string {
  const token = issueCsrfToken();
  response.headers.append("Set-Cookie", buildCsrfSetCookie(token));
  return token;
}

export function getCookieCsrfToken(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === CSRF_COOKIE_NAME) {
      const value = rest.join("=").trim();
      return value || null;
    }
  }
  return null;
}

/** Submitted token for API routes: header only (never URL/query — leaks to logs). */
export function getSubmittedCsrfToken(request: Request): string | null {
  const value = request.headers.get(CSRF_HEADER_NAME);
  if (!value) return null;
  const token = value.trim();
  // Basic shape check: 64 lowercase hex chars. Rejects garbage early and
  // keeps the comparison input well-formed.
  if (!/^[0-9a-f]{64}$/.test(token)) return "!!malformed!!";
  return token;
}

/**
 * Constant-time comparison. Returns false for missing inputs without
 * throwing, so callers can treat every failure uniformly.
 */
export function csrfTokensEqual(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** True only when a well-formed submitted token matches the cookie token. */
export function verifyCsrfRequest(request: Request): boolean {
  return csrfTokensEqual(getSubmittedCsrfToken(request), getCookieCsrfToken(request));
}

/**
 * Guard for cookie-authenticated API mutations. Returns a 403 response when
 * the CSRF check fails, or null when the request may proceed.
 */
export function requireCsrf(request: Request): NextResponse | null {
  if (!verifyCsrfRequest(request)) {
    return problemResponse({ status: 403, detail: "Invalid CSRF token" });
  }
  return null;
}

/**
 * Guard for cookie-authenticated server actions. The token is passed as an
 * explicit argument (action invocations cannot set headers); the expected
 * value is read from the request cookies server-side.
 */
export async function verifyCsrfAction(submittedToken: string | null | undefined): Promise<boolean> {
  if (typeof submittedToken !== "string" || !submittedToken) return false;
  // Lazy import: keeps this module importable in unit tests without a
  // Next.js request scope.
  const { cookies } = await import("next/headers");
  const store = await cookies();
  const expected = store.get(CSRF_COOKIE_NAME)?.value ?? null;
  if (!/^[0-9a-f]{64}$/.test(submittedToken)) return false;
  return csrfTokensEqual(submittedToken, expected);
}
