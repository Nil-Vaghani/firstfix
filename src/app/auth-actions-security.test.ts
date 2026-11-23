/**
 * Regression tests — logout CSRF and session clearing (in `src/app/auth-actions.ts`).
 *
 * - `logoutAction` requires the double-submit CSRF token like any other
 *   cookie-authenticated mutation; a forged cross-origin sign-out is
 *   rejected before any session state is touched. A valid token preserves
 *   the normal sign-out (session row deleted, cookie cleared, redirect).
 */
jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  redirect: jest.fn(),
}));

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
  headers: jest.fn(),
}));

jest.mock("@/lib/csrf", () => ({
  verifyCsrfAction: jest.fn(),
}));

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/auth", () => ({
  clearSessionCookie: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    session: { deleteMany: jest.fn() },
  },
}));

import { logoutAction } from "./auth-actions";
import { verifyCsrfAction } from "@/lib/csrf";
import { clearSessionCookie } from "@/lib/auth";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

const mockVerifyCsrf = verifyCsrfAction as jest.Mock;
const mockClearCookie = clearSessionCookie as jest.Mock;
const mockCookies = cookies as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe("logoutAction CSRF", () => {
  it("rejects a forged sign-out before touching session state", async () => {
    mockVerifyCsrf.mockResolvedValue(false);

    const result = await logoutAction("attacker-token");

    expect(result.success).toBe(false);
    expect(mockCookies).not.toHaveBeenCalled();
    expect(prisma.session.deleteMany).not.toHaveBeenCalled();
    expect(mockClearCookie).not.toHaveBeenCalled();
  });

  it("preserves normal sign-out with a valid token", async () => {
    mockVerifyCsrf.mockResolvedValue(true);
    mockCookies.mockResolvedValue({ get: () => ({ value: "session-token" }) });
    (prisma.session.deleteMany as unknown as jest.Mock).mockResolvedValue({ count: 1 });

    const result = await logoutAction("valid-csrf-token");

    expect(result).toEqual({ success: true, data: { redirectTo: "/login" } });
    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { sessionToken: "session-token" } });
    expect(mockClearCookie).toHaveBeenCalled();
  });

  it("signs out cleanly with a valid token even without a session cookie", async () => {
    mockVerifyCsrf.mockResolvedValue(true);
    mockCookies.mockResolvedValue({ get: () => undefined });

    const result = await logoutAction("valid-csrf-token");

    expect(result).toEqual({ success: true, data: { redirectTo: "/login" } });
    expect(mockClearCookie).toHaveBeenCalled();
  });

  it("invalidates Auth.js JWT session cookie on logout (best-effort)", async () => {
    mockVerifyCsrf.mockResolvedValue(true);
    mockCookies.mockResolvedValue({ get: () => ({ value: "session-token" }) });

    const result = await logoutAction("valid-csrf-token");

    expect(result).toEqual({ success: true, data: { redirectTo: "/login" } });
    expect(mockClearCookie).toHaveBeenCalled();
    // verify cookies() was called twice (firstfix_session + Auth.js cookie)
    expect(mockCookies).toHaveBeenCalledTimes(2);
  });
});
