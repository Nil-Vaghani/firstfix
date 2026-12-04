import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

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
      return redirectResponse;
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: ["/ops/:path*", "/install/:path*", "/api/:path*"],
};
