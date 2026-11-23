/**
 * Regression tests: logout genuinely invalidates the session.
 *
 * `logoutAction` deletes the session row and clears the cookie (pinned in
 * `auth-actions-security.test.ts`). These tests close the loop with mocked
 * persistence: after a successful sign-out, `getSession()` resolves null
 * and both the page guard (`requireAuth`) and the server-action guard
 * (`requireActionInstallerOrAbove`) reject with `UnauthorizedError` — so
 * protected pages AND mutations are unreachable, not merely redirected.
 * All persistence is mocked; no database is touched.
 */
jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
  headers: jest.fn().mockResolvedValue(new Headers()),
}));

jest.mock("@/lib/csrf", () => ({
  verifyCsrfAction: jest.fn().mockResolvedValue(true),
}));

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/auth-config", () => ({
  auth: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    session: { deleteMany: jest.fn(), findUnique: jest.fn() },
  },
}));

import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getSession, requireAuth } from "@/lib/auth";
import { requireActionInstallerOrAbove } from "@/lib/server-auth";
import { UnauthorizedError } from "@/lib/errors";
import { logoutAction } from "@/app/auth-actions";

const mockCookies = cookies as jest.Mock;
const mockDeleteMany = prisma.session.deleteMany as unknown as jest.Mock;
const mockFindUnique = prisma.session.findUnique as unknown as jest.Mock;

// In-memory session table + cookie jar: logout's deleteMany genuinely
// removes the row and clearSessionCookie genuinely drops the cookie, so
// later reads observe the removal on both layers.
let sessionRows: Record<string, object> = {};
let cookieJar: Record<string, string> = {};

beforeEach(() => {
  jest.clearAllMocks();
  sessionRows = {
    "session-token": {
      sessionToken: "session-token",
      expires: new Date(Date.now() + 3600_000),
      user: {
        id: "user-1",
        email: "installer@example.test",
        name: "Installer",
        role: "INSTALLER",
        status: "ACTIVE",
        organizationId: "org-1",
        organization: { id: "org-1", slug: "org-1" },
      },
    },
  };
  cookieJar = {
    firstfix_session: "session-token",
    "__Secure-authjs.session-token": "jwt-token",
    "authjs.session-token": "jwt-token",
  };
  mockCookies.mockResolvedValue({
    get: (name: string) => (cookieJar[name] ? { value: cookieJar[name] } : undefined),
    set: jest.fn((name: string, value: string) => {
      cookieJar[name] = value;
    }),
    delete: jest.fn((name: string) => {
      delete cookieJar[name];
    }),
  });
  mockDeleteMany.mockImplementation(async ({ where }: { where: { sessionToken: string } }) => {
    const existed = sessionRows[where.sessionToken] ? 1 : 0;
    delete sessionRows[where.sessionToken];
    return { count: existed };
  });
  mockFindUnique.mockImplementation(async ({ where }: { where: { sessionToken: string } }) => {
    return sessionRows[where.sessionToken] ?? null;
  });
});

describe("logout invalidates the session", () => {
  it("deletes the session row and clears access for pages and actions", async () => {
    // Sanity: session is valid before logout.
    expect(await getSession()).toMatchObject({ user: { id: "user-1" } });

    const result = await logoutAction("valid-csrf-token");
    expect(result).toEqual({ success: true, data: { redirectTo: "/login" } });
    expect(mockDeleteMany).toHaveBeenCalledWith({ where: { sessionToken: "session-token" } });
    expect(cookieJar["firstfix_session"]).toBeUndefined();
    expect(cookieJar["__Secure-authjs.session-token"]).toBeUndefined();
    expect(cookieJar["authjs.session-token"]).toBeUndefined();

    // After logout the cookie's token resolves to no session anywhere.
    expect(await getSession()).toBeNull();
    await expect(requireAuth()).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(requireActionInstallerOrAbove()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("a forged logout leaves the session usable (rejected before any delete)", async () => {
    const { verifyCsrfAction } = await import("@/lib/csrf");
    (verifyCsrfAction as jest.Mock).mockResolvedValueOnce(false);

    const result = await logoutAction("attacker-token");
    expect(result.success).toBe(false);
    expect(mockDeleteMany).not.toHaveBeenCalled();
    expect(await getSession()).toMatchObject({ user: { id: "user-1" } });
  });
});
