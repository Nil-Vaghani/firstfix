"use strict";

import { NextResponse } from "next/server";
import { buildCsrfSetCookie, issueCsrfToken } from "@/lib/csrf";

/**
 * Bootstrap endpoint for CSRF double-submit tokens.
 * Issues a fresh token cookie and returns it in the body for clients that
 * need it before their first mutation (e.g. server-action callers that
 * pass the token as an argument). Safe method: no state change beyond
 * rotating the caller's own token.
 */
export async function GET() {
  const token = issueCsrfToken();
  const response = NextResponse.json({ csrfToken: token });
  response.headers.append("Set-Cookie", buildCsrfSetCookie(token));
  return response;
}
