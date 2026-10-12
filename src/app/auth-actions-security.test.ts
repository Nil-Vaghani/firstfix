/**
 * Phase 7.6 regression tests — logout CSRF and self-service registration
 * privilege (legacy `src/app/auth-actions.ts` surface).
 *
 * - `logoutAction` requires the double-submit CSRF token like any other
 *   cookie-authenticated mutation; a forged cross-origin sign-out is
 *   rejected before any session state is touched. A valid token preserves
 *   the normal sign-out (session row deleted, cookie cleared, redirect).
 * - `registerAction` grants ORG_ADMIN only inside a brand-new organization
 *   and honors no client-supplied role: there is no role field to smuggle.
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

jest.mock("@/lib/login-throttle", () => ({
  checkLoginAllowed: jest.fn(),
}));

jest.mock("@/lib/rate-limit", () => ({
  getClientIpFromHeaders: jest.fn().mockReturnValue("127.0.0.1"),
}));

jest.mock("@/lib/auth", () => ({
  validateCredentials: jest.fn(),
  createSession: jest.fn(),
  setSessionCookie: jest.fn(),
  clearSessionCookie: jest.fn(),
  registerUser: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    session: { deleteMany: jest.fn() },
    user: { findUnique: jest.fn(), create: jest.fn() },
    organization: { findUnique: jest.fn(), create: jest.fn() },
    verificationToken: { findUnique: jest.fn(), create: jest.fn(), delete: jest.fn() },
  },
}));

import { logoutAction, registerAction } from "./auth-actions";
import { verifyCsrfAction } from "@/lib/csrf";
import { clearSessionCookie, registerUser } from "@/lib/auth";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

const mockVerifyCsrf = verifyCsrfAction as jest.Mock;
const mockClearCookie = clearSessionCookie as jest.Mock;
const mockCookies = cookies as jest.Mock;
const mockRegisterUser = registerUser as jest.Mock;

function formData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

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

  it("invalidate Auth.js JWT session cookie on logout (best-effort)", async () => {
    mockVerifyCsrf.mockResolvedValue(true);
    mockCookies.mockResolvedValue({ get: () => ({ value: "session-token" }) });

    const result = await logoutAction("valid-csrf-token");

    expect(result).toEqual({ success: true, data: { redirectTo: "/login" } });
    expect(mockClearCookie).toHaveBeenCalled();
    // verify cookies() was called twice (firstfix_session + Auth.js cookie)
    expect(mockCookies).toHaveBeenCalledTimes(2);
  });
});

describe("registerAction privilege", () => {
  const validForm = () =>
    formData({
      email: "new@example.com",
      password: "StrongPass123!",
      confirmPassword: "StrongPass123!",
      name: "New User",
      organizationName: "New Org",
      organizationSlug: "new-org",
    });

  it("grants ORG_ADMIN only inside the newly created organization", async () => {
    mockRegisterUser.mockResolvedValue({ id: "user-1" });
    const { createSession } = await import("@/lib/auth");
    (createSession as jest.Mock).mockResolvedValue("token");

    const result = await registerAction(validForm());

    expect(result).toEqual({ success: true, data: { redirectTo: "/" } });
    expect(mockRegisterUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: "new@example.com", organizationSlug: "new-org", role: "ORG_ADMIN" }),
    );
  });

  it("offers no client role field — smuggled roles cannot escalate", async () => {
    mockRegisterUser.mockResolvedValue({ id: "user-1" });
    const { createSession } = await import("@/lib/auth");
    (createSession as jest.Mock).mockResolvedValue("token");

    // FormData silently drops nothing, but registerAction reads a fixed
    // allowlist (email/password/confirmPassword/name/organization*): even
    // with extra fields present, the created role stays ORG_ADMIN.
    const fd = validForm();
    fd.append("role", "SUPER_ADMIN");
    fd.append("organizationId", "org-victim");

    await registerAction(fd);

    const call = mockRegisterUser.mock.calls[0][0];
    expect(call.role).toBe("ORG_ADMIN");
    expect(call).not.toHaveProperty("organizationId");
  });
});
