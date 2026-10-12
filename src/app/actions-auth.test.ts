/**
 * Phase 7.1 regression tests — unified Auth.js authentication for job mutations.
 *
 * Proves that `src/app/actions.ts` authorizes via the Auth.js session helper
 * (`@/lib/server-auth`, backed by `auth()` JWT + DB revalidation) and never
 * via the legacy `firstfix_session` cookie (`@/lib/auth#getSession`):
 *
 * - unauthenticated callers are rejected with UNAUTHORIZED
 * - disallowed roles are rejected with FORBIDDEN (role-based authorization)
 * - permitted roles succeed (successful authorization)
 * - audit events fire only on the authenticated path (mock-observed)
 *
 * No database is required: prisma, Auth.js session, CSRF and audit are mocked.
 */
import { UnauthorizedError, ForbiddenError } from "@/lib/errors";

jest.mock("next/headers", () => ({
  headers: jest.fn().mockResolvedValue(new Headers()),
}));

// Job-mutation throttle (mocked allow here — real behavior is pinned in
// actions-rate-limit.test.ts so these suites stay focused on authorization).
jest.mock("@/lib/rate-limit", () => ({
  checkServerActionRateLimit: jest.fn().mockResolvedValue({ allowed: true, retryAfterSec: 0 }),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/csrf", () => ({
  verifyCsrfAction: jest.fn(),
}));

jest.mock("@/lib/audit", () => {
  const actual = jest.requireActual("@/lib/audit");
  return { ...actual, logAudit: jest.fn().mockResolvedValue(undefined) };
});

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn(),
  requireActionInstallerOrAbove: jest.fn(),
  requireActionOpsOrAdmin: jest.fn(),
}));

// Legacy helper must NOT be consulted by job mutations anymore.
jest.mock("@/lib/auth", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    checkItem: { findFirst: jest.fn(), update: jest.fn() },
    job: { findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    photoAsset: { findFirst: jest.fn() },
    visit: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { updateCheck, verifyJob, requestRework, submitJob } from "./actions";
import { getServerSession, requireActionInstallerOrAbove, requireActionOpsOrAdmin } from "@/lib/server-auth";
import { getSession as legacyGetSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifyCsrfAction } from "@/lib/csrf";
import { logAudit } from "@/lib/audit";

const mockGetServerSession = getServerSession as jest.Mock;
const mockRequireInstaller = requireActionInstallerOrAbove as jest.Mock;
const mockRequireOps = requireActionOpsOrAdmin as jest.Mock;
const mockLegacyGetSession = legacyGetSession as jest.Mock;
const mockVerifyCsrf = verifyCsrfAction as jest.Mock;
const mockLogAudit = logAudit as jest.Mock;

const mockCheckFindFirst = prisma.checkItem.findFirst as unknown as jest.Mock;
const mockCheckUpdate = prisma.checkItem.update as unknown as jest.Mock;
const mockJobFindFirst = prisma.job.findFirst as unknown as jest.Mock;
const mockJobUpdateMany = prisma.job.updateMany as unknown as jest.Mock;
const mockTransaction = prisma.$transaction as unknown as jest.Mock;
const mockVisitCreate = prisma.visit.create as unknown as jest.Mock;

function installerSession() {
  return {
    user: {
      id: "user-installer-1",
      email: "installer@example.com",
      name: "Installer One",
      role: "INSTALLER",
      organizationId: "org-1",
      organizationSlug: "demo",
    },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  };
}

function opsSession() {
  return {
    user: {
      id: "user-ops-1",
      email: "ops@example.com",
      name: "Ops User",
      role: "OPS",
      organizationId: "org-1",
      organizationSlug: "demo",
    },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockVerifyCsrf.mockResolvedValue(true);
  mockLogAudit.mockResolvedValue(undefined);
  // Transactions execute the callback against the mocked client, so tx.*
  // calls land on the same model mocks (mirrors interactive transactions).
  mockTransaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(prisma));
  mockJobUpdateMany.mockResolvedValue({ count: 1 });
  mockVisitCreate.mockResolvedValue({ id: "visit-1" });
});

describe("unified Auth.js session for job mutations", () => {
  it("rejects updateCheck when unauthenticated (UNAUTHORIZED)", async () => {
    mockRequireInstaller.mockRejectedValue(new UnauthorizedError("Unauthorized"));
    mockGetServerSession.mockResolvedValue(null);

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("UNAUTHORIZED");
    }
    expect(mockCheckUpdate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("rejects verifyJob when unauthenticated (UNAUTHORIZED)", async () => {
    mockRequireOps.mockRejectedValue(new UnauthorizedError("Unauthorized"));

    const result = await verifyJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("UNAUTHORIZED");
    }
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("rejects ops-only verifyJob for INSTALLER role (FORBIDDEN)", async () => {
    mockRequireOps.mockRejectedValue(new ForbiddenError("Insufficient permissions"));

    const result = await verifyJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("FORBIDDEN");
    }
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
  });

  it("rejects installer mutation for VIEWER role (FORBIDDEN)", async () => {
    mockRequireInstaller.mockRejectedValue(new ForbiddenError("Insufficient permissions"));

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("FORBIDDEN");
    }
    expect(mockCheckUpdate).not.toHaveBeenCalled();
  });

  it("authorizes updateCheck for an assigned INSTALLER via Auth.js session", async () => {
    const session = installerSession();
    mockRequireInstaller.mockResolvedValue(session);
    mockGetServerSession.mockResolvedValue(session);
    mockCheckFindFirst.mockResolvedValue({
      id: "check-1",
      jobId: "job-1",
      job: { id: "job-1", status: "ASSIGNED", organizationId: "org-1" },
    });
    // Assignment lookup and the transactional state re-read both resolve.
    mockJobFindFirst.mockResolvedValue({ id: "job-1", status: "ASSIGNED" });
    mockCheckUpdate.mockResolvedValue({ id: "check-1" });

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockCheckUpdate).toHaveBeenCalled();
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "UPDATE_CHECK", entity: "CheckItem", entityId: "check-1" }),
    );
    // Legacy cookie session must never be consulted.
    expect(mockLegacyGetSession).not.toHaveBeenCalled();
  });

  it("authorizes verifyJob for OPS via Auth.js session", async () => {
    const session = opsSession();
    mockRequireOps.mockResolvedValue(session);
    mockGetServerSession.mockResolvedValue(session);
    mockJobFindFirst.mockResolvedValue({ id: "job-1", status: "SUBMITTED", organizationId: "org-1", checks: [{ id: "check-1", required: true, type: "BOOLEAN", done: true, valueText: "true", photoId: null, photoData: null, photo: null }] });

    const result = await verifyJob("job-1", "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockJobUpdateMany).toHaveBeenCalledWith({
      where: { id: "job-1", organizationId: "org-1", status: "SUBMITTED" },
      data: expect.objectContaining({ status: "CLOSED" }),
    });
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "VERIFY_JOB", entity: "Job", entityId: "job-1" }),
    );
    expect(mockLegacyGetSession).not.toHaveBeenCalled();
  });

  it("authorizes requestRework for OPS and creates the rework visit", async () => {
    const session = opsSession();
    mockRequireOps.mockResolvedValue(session);
    mockGetServerSession.mockResolvedValue(session);
    mockJobFindFirst.mockResolvedValue({ id: "job-1", status: "SUBMITTED", organizationId: "org-1" });

    const result = await requestRework("job-1", "Missing photo evidence", "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockTransaction).toHaveBeenCalled();
    expect(mockVisitCreate).toHaveBeenCalled();
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "REQUEST_REWORK", entity: "Job", entityId: "job-1" }),
    );
    expect(mockLegacyGetSession).not.toHaveBeenCalled();
  });

  it("authorizes submitJob for an assigned INSTALLER when the gate passes", async () => {
    const session = installerSession();
    mockRequireInstaller.mockResolvedValue(session);
    mockGetServerSession.mockResolvedValue(session);
    // Assignment check (installerName match).
    mockJobFindFirst.mockResolvedValueOnce({ id: "job-1" });
    // Job fetch with one required BOOLEAN check that passes (done + valueText "true").
    mockJobFindFirst.mockResolvedValueOnce({
      id: "job-1",
      status: "IN_PROGRESS",
      organizationId: "org-1",
      checks: [
        {
          id: "check-1",
          required: true,
          type: "BOOLEAN",
          done: true,
          valueText: "true",
          photoId: null,
          photoData: null,
          photo: null,
        },
      ],
    });
    mockJobUpdateMany.mockResolvedValue({ count: 1 });

    const result = await submitJob("job-1", "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "SUBMIT_JOB", entity: "Job", entityId: "job-1" }),
    );
    expect(mockLegacyGetSession).not.toHaveBeenCalled();
  });

  it("still enforces CSRF on job mutations", async () => {
    mockVerifyCsrf.mockResolvedValue(false);

    const result = await updateCheck("check-1", { done: true }, "bad-token");

    expect(result.success).toBe(false);
    expect(mockRequireInstaller).not.toHaveBeenCalled();
    expect(mockCheckUpdate).not.toHaveBeenCalled();
  });
});
