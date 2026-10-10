"use strict";

const CSRF_COOKIE_NAME = "firstfix_csrfToken";

export function getCsrfTokenFromRequest(request: Request): string | null {
  const header = request.headers.get("X-CSRF-Token");
  if (header) return header;

  const body = request.body;
  if (typeof body === "string") {
    try {
      const parsed = new URLSearchParams(body);
      return parsed.get("csrfToken") || null;
    } catch {
      return null;
    }
  }
  if (body && typeof body === "object") {
    const formData = new FormData();
    if (body instanceof FormData) {
      return body.get("csrfToken") as string | null;
    }
  }
  return null;
}

export function setCsrfTokenCookie(token: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${CSRF_COOKIE_NAME}=${token}; Path=/; SameSite=Strict; Secure`;
}

export function getCsrfTokenCookie(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const cookies = document.cookie.split("; ");
  const cookie = cookies.find((c) => c.startsWith(`${CSRF_COOKIE_NAME}=`));
  return cookie ? cookie.split("=")[1] : undefined;
}

/**
 * Generate a CSRF token and return it.
 * In production, this should be stored server-side and validated per-session.
 * For this app, we use a double-submit cookie pattern: the server sets a
 * token in a CSRF cookie, and the client sends it back as a header or form field.
 */
export async function generateAndSetCsrfToken(request: Request, response: Response): Promise<string> {
  const token = crypto.randomUUID();
  // Set CSRF token cookie via Set-Cookie header (double-submit cookie pattern)
  // Format: name=value; Path=/; SameSite=Strict; Secure; HttpOnly (if needed)
  const cookieHeader = `${CSRF_COOKIE_NAME}=${token}; Path=/; SameSite=Strict; Secure`;
  response.headers.set("Set-Cookie", cookieHeader);
  return token;
}

export function validateCsrfToken(request: Request, expectedToken: string): boolean {
  const token = getCsrfTokenFromRequest(request);
  if (!token) return false;
  // Compare tokens in constant time (simple string comparison is fine for CSRF)
  return token === expectedToken;
}