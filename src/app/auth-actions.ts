"use server";

import { revalidatePath } from "next/cache";
import { clearSessionCookie } from "@/lib/auth";
import { ActionResult, errorResult, successResult } from "@/lib/errors";
import { verifyCsrfAction } from "@/lib/csrf";
import { reportError } from "@/lib/monitoring";

type RedirectResult = { redirectTo: string };

export async function logoutAction(csrfToken: string): Promise<ActionResult<RedirectResult>> {
  try {
    // CSRF: sign-out destroys the session, so the double-submit token is
    // required exactly like any other cookie-authenticated mutation. A
    // cross-origin attacker cannot read the cookie value and therefore
    // cannot forge a sign-out.
    if (!(await verifyCsrfAction(csrfToken))) {
      return errorResult(new Error("Invalid CSRF token"));
    }

    const cookieStore = await import("next/headers").then((m) => m.cookies());
    const sessionToken = cookieStore.get("firstfix_session")?.value;

    if (sessionToken) {
      const { prisma } = await import("@/lib/db");
      await prisma.session.deleteMany({ where: { sessionToken } });
    }

    await clearSessionCookie();

    // Invalidate the Auth.js JWT session cookie as well across both HTTP and HTTPS.
    // Auth.js in production (HTTPS) uses "__Secure-authjs.session-token"
    // (or "__Secure-next-auth.session-token"). In development (HTTP) it uses
    // "authjs.session-token" or "next-auth.session-token".
    // We clear all variants with maxAge=0 and delete() so the browser drops
    // the authenticated session regardless of host protocol or Auth.js version.
    try {
      const authCookieStore = await import("next/headers").then((m) => m.cookies());
      const authCookieNames = [
        "__Secure-authjs.session-token",
        "authjs.session-token",
        "__Secure-next-auth.session-token",
        "next-auth.session-token",
      ];
      for (const name of authCookieNames) {
        if (typeof authCookieStore.set === "function") {
          authCookieStore.set(name, "", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production" || name.startsWith("__Secure-"),
            sameSite: "lax" as const,
            maxAge: 0,
            path: "/",
          });
        }
        if (typeof authCookieStore.delete === "function") {
          authCookieStore.delete(name);
        }
      }
    } catch {
      // Best-effort only: never fail logout because of session cookie cleanup.
    }

    revalidatePath("/");
    return successResult<RedirectResult>({ redirectTo: "/login" });
  } catch (error) {
    reportError(error, { action: "logoutAction" });
    return errorResult(new Error("Logout failed"));
  }
}
