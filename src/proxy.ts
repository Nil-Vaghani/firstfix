import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function toOrigin(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (!trimmed) return "";
  try {
    return new URL(trimmed).origin;
  } catch {
    return "";
  }
}

export function buildCspHeader(nonce: string, env: Record<string, string | undefined> = process.env): string {
  const isDev = env.NODE_ENV === "development";
  const storageOrigins = Array.from(
    new Set(
      [
        toOrigin(env.S3_ENDPOINT),
        toOrigin(env.S3_PUBLIC_HOST),
        env.R2_ACCOUNT_ID?.trim()
          ? `https://${env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`
          : "",
      ].filter(Boolean),
    ),
  ).join(" ");

  return `
    default-src 'self';
    script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""};
    style-src 'self' 'unsafe-inline';
    img-src 'self' data:${storageOrigins ? ` ${storageOrigins}` : ""};
    font-src 'self';
    connect-src 'self'${storageOrigins ? ` ${storageOrigins}` : ""}${isDev ? " ws: wss:" : ""};
    frame-ancestors 'none';
    base-uri 'self';
    form-action 'self';
  `
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveRequestId(incoming: string | null): string {
  const trimmed = (incoming ?? "").trim();
  if (REQUEST_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return crypto.randomUUID();
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = resolveRequestId(request.headers.get("x-request-id"));
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const cspHeader = buildCspHeader(nonce);

  // Protect /ops and /install routes from unauthenticated access.
  // Performing this check at the proxy level ensures unauthenticated
  // requests are immediately redirected (HTTP 307) before any page skeleton
  // is streamed, preventing client hydration lockups.
  if (pathname.startsWith("/ops") || pathname.startsWith("/install")) {
    const hasSession =
      request.cookies.has("authjs.session-token") ||
      request.cookies.has("__Secure-authjs.session-token") ||
      request.cookies.has("next-auth.session-token") ||
      request.cookies.has("__Secure-next-auth.session-token");

    if (!hasSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      const redirectResponse = NextResponse.redirect(loginUrl);
      redirectResponse.headers.set("x-request-id", requestId);
      redirectResponse.headers.set("Content-Security-Policy", cspHeader);
      return redirectResponse;
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-request-id", requestId);
  response.headers.set("Content-Security-Policy", cspHeader);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|fonts/|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml).*)",
  ],
};
