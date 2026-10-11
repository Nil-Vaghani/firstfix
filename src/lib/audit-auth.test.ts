/**
 * Phase 7.1 regression tests — audit logging uses the authenticated Auth.js actor.
 *
 * `logAudit` must attribute events to the Auth.js JWT session
 * (`@/lib/server-auth#getServerSession`, re-validated against the DB) and
 * never to the legacy `firstfix_session` cookie (`@/lib/auth#getSession`).
 */
jest.mock("@/lib/db", () => ({
  prisma: {
    auditLog: { create: jest.fn() },
  },
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn(),
}));

jest.mock("@/lib/auth", () => ({
  getSession: jest.fn(),
}));

import { logAudit } from "./audit";
import { getServerSession } from "./server-auth";
import { getSession as legacyGetSession } from "./auth";
import { prisma } from "./db";

const mockGetServerSession = getServerSession as jest.Mock;
const mockLegacyGetSession = legacyGetSession as jest.Mock;
const mockCreate = prisma.auditLog.create as unknown as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe("logAudit Auth.js attribution", () => {
  it("writes organizationId/userId from the authenticated Auth.js session", async () => {
    mockGetServerSession.mockResolvedValue({
      user: {
        id: "user-ops-1",
        email: "ops@example.com",
        name: "Ops User",
        role: "OPS",
        organizationId: "org-1",
        organizationSlug: "demo",
      },
      expires: new Date(Date.now() + 3600_000).toISOString(),
    });
    mockCreate.mockResolvedValue({ id: "audit-1" });

    await logAudit({ action: "VERIFY_JOB", entity: "Job", entityId: "job-1" });

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: "org-1",
        userId: "user-ops-1",
        action: "VERIFY_JOB",
        entity: "Job",
        entityId: "job-1",
      }),
    });
    expect(mockLegacyGetSession).not.toHaveBeenCalled();
  });

  it("skips silently when there is no authenticated session (no throw, no write)", async () => {
    mockGetServerSession.mockResolvedValue(null);

    await expect(
      logAudit({ action: "UPDATE_CHECK", entity: "CheckItem", entityId: "check-1" }),
    ).resolves.toBeUndefined();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockLegacyGetSession).not.toHaveBeenCalled();
  });

  it("never trusts client-supplied actor fields — session is the only source", async () => {
    mockGetServerSession.mockResolvedValue({
      user: {
        id: "user-real",
        email: "real@example.com",
        name: "Real User",
        role: "OPS",
        organizationId: "org-real",
        organizationSlug: "real",
      },
      expires: new Date(Date.now() + 3600_000).toISOString(),
    });
    mockCreate.mockResolvedValue({ id: "audit-2" });

    // logAudit's input shape has no user/org fields by design; even if a
    // caller tried to smuggle them via metadata, the top-level attribution
    // must still come from the session.
    await logAudit({
      action: "SUBMIT_JOB",
      entity: "Job",
      entityId: "job-9",
      metadata: { userId: "attacker", organizationId: "org-evil" },
    });

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: "org-real",
        userId: "user-real",
      }),
    });
    const written = mockCreate.mock.calls[0][0].data;
    expect(written.organizationId).not.toBe("org-evil");
    expect(written.userId).not.toBe("attacker");
  });
});
