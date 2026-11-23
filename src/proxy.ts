import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/ops/:path*", "/install/:path*"],
};
