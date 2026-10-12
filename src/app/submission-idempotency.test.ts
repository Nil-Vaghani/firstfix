/**
 * Phase 7.4 regression tests — idempotent submissions and atomic state
 * transitions (`src/app/actions.ts`).
 *
 * Proves, with mocked persistence:
 *
 * - retrying submit/verify/rework on an already-transitioned job is a success
 *   no-op (no duplicate write, original timestamps kept, no duplicate audit)
 * - a concurrent transition between read and write claims zero rows and is
 *   reported as a generic INVALID_STATE error (no second submission, no
 *   existence oracle)
 * - the verification gate is evaluated on transaction-fresh data
 * - an edit racing a submit is blocked by the transactional state re-read
 *   (edits after submission), and the first-edit ASSIGNED to IN_PROGRESS
 *   move tolerates losing the race
 *
 * No database is required: prisma, Auth.js session, CSRF and audit are mocked.
 */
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

jest.mock("@/lib/db", () => ({
  prisma: {
    checkItem: { findFirst: jest.fn(), update: jest.fn() },
    job: { findFirst: jest.fn(), updateMany: jest.fn() },
    photoAsset: { findFirst: jest.fn() },
    visit: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { updateCheck, submitJob, verifyJob, requestRework } from "./actions";
import { getServerSession, requireActionInstallerOrAbove, requireActionOpsOrAdmin } from "@/lib/server-auth";
import { prisma } from "@/lib/db";
import { verifyCsrfAction } from "@/lib/csrf";
import { logAudit } from "@/lib/audit";

const mockGetServerSession = getServerSession as jest.Mock;
const mockRequireInstaller = requireActionInstallerOrAbove as jest.Mock;
const mockRequireOps = requireActionOpsOrAdmin as jest.Mock;
const mockVerifyCsrf = verifyCsrfAction as jest.Mock;
const mockLogAudit = logAudit as jest.Mock;

const mockCheckFindFirst = prisma.checkItem.findFirst as unknown as jest.Mock;
const mockCheckUpdate = prisma.checkItem.update as unknown as jest.Mock;
const mockJobFindFirst = prisma.job.findFirst as unknown as jest.Mock;
const mockJobUpdateMany = prisma.job.updateMany as unknown as jest.Mock;
const mockTransaction = prisma.$transaction as unknown as jest.Mock;
const mockVisitCreate = prisma.visit.create as unknown as jest.Mock;

function session(role: string) {
  return {
    user: {
      id: "user-1",
      email: "user@example.com",
      name: "Installer One",
      role,
      organizationId: "org-1",
      organizationSlug: "demo",
    },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  };
}

function passingCheck() {
  return {
    id: "check-1",
    required: true,
    type: "BOOLEAN",
    done: true,
    valueText: "true",
    photoId: null,
    photoData: null,
    photo: null,
  };
}

function failingCheck() {
  return {
    id: "check-1",
    required: true,
    type: "BOOLEAN",
    done: false,
    valueText: null,
    photoId: null,
    photoData: null,
    photo: null,
  };
}

function pendingPhotoCheck() {
  return {
    id: "check-1",
    required: true,
    type: "PHOTO",
    done: true,
    valueText: null,
    photoId: "photo-123",
    photoData: null,
    photo: { status: "PENDING" as const },
  };
}

function failingPhotoCheck() {
  return {
    id: "check-1",
    required: true,
    type: "PHOTO",
    done: true,
    valueText: null,
    photoId: "photo-123",
    photoData: null,
    photo: { status: "FAILED" as const },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockVerifyCsrf.mockResolvedValue(true);
  mockLogAudit.mockResolvedValue(undefined);
  mockTransaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(prisma));
  mockVisitCreate.mockResolvedValue({ id: "visit-1" });
});

function asInstaller() {
  const s = session("INSTALLER");
  mockRequireInstaller.mockResolvedValue(s);
  mockGetServerSession.mockResolvedValue(s);
}

function asOps() {
  const s = session("OPS");
  mockRequireOps.mockResolvedValue(s);
  mockGetServerSession.mockResolvedValue(s);
}

describe("submitJob idempotency and atomicity", () => {
  it("treats retrying an already SUBMITTED job as a success no-op", async () => {
    asInstaller();
    mockJobFindFirst
      .mockResolvedValueOnce({ id: "job-1" }) // assignment check
      .mockResolvedValueOnce({ id: "job-1", status: "SUBMITTED", organizationId: "org-1", checks: [] });

    const result = await submitJob("job-1", "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("reports a concurrent transition as generic INVALID_STATE without a second write", async () => {
    asInstaller();
    mockJobFindFirst
      .mockResolvedValueOnce({ id: "job-1" }) // assignment check
      .mockResolvedValueOnce({
        id: "job-1",
        status: "IN_PROGRESS",
        organizationId: "org-1",
        checks: [passingCheck()],
      });
    // A concurrent actor moved the job after our read: guarded claim hits nothing.
    mockJobUpdateMany.mockResolvedValue({ count: 0 });

    const result = await submitJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
      expect(result.message).toBe("Job is not open for submission");
    }
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("evaluates the verification gate on freshly re-read checks", async () => {
    asInstaller();
    mockJobFindFirst
      .mockResolvedValueOnce({ id: "job-1" }) // assignment check
      .mockResolvedValueOnce({
        id: "job-1",
        status: "IN_PROGRESS",
        organizationId: "org-1",
        checks: [failingCheck()],
      });

    const result = await submitJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
      expect(result.message).toMatch(/required check\(s\) failing/);
    }
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });
});

describe("verifyJob idempotency and atomicity", () => {
  it("treats re-verifying a CLOSED job as a success no-op", async () => {
    asOps();
    mockJobFindFirst.mockResolvedValue({ id: "job-1", status: "CLOSED", organizationId: "org-1" });

    const result = await verifyJob("job-1", "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("reports a concurrent transition as generic INVALID_STATE", async () => {
    asOps();
    mockJobFindFirst.mockResolvedValue({
      id: "job-1",
      status: "SUBMITTED",
      organizationId: "org-1",
      checks: [passingCheck()],
    });
    mockJobUpdateMany.mockResolvedValue({ count: 0 });

    const result = await verifyJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
    }
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("rejects verification when a required check is incomplete", async () => {
    asOps();
    mockJobFindFirst.mockResolvedValue({
      id: "job-1",
      status: "SUBMITTED",
      organizationId: "org-1",
      checks: [failingCheck()],
    });

    const result = await verifyJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
      expect(result.message).toMatch(/required check\(s\) failing or incomplete/);
    }
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("rejects verification when a required photo check is PENDING", async () => {
    asOps();
    mockJobFindFirst.mockResolvedValue({
      id: "job-1",
      status: "SUBMITTED",
      organizationId: "org-1",
      checks: [pendingPhotoCheck()],
    });

    const result = await verifyJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
      expect(result.message).toMatch(/required check\(s\) failing or incomplete/);
    }
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("rejects verification when a required photo check has FAILED status", async () => {
    asOps();
    mockJobFindFirst.mockResolvedValue({
      id: "job-1",
      status: "SUBMITTED",
      organizationId: "org-1",
      checks: [failingPhotoCheck()],
    });

    const result = await verifyJob("job-1", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
      expect(result.message).toMatch(/required check\(s\) failing or incomplete/);
    }
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  });

describe("requestRework idempotency and atomicity", () => {
  it("does not create a duplicate visit when the job is already REWORK", async () => {
    asOps();
    mockJobFindFirst.mockResolvedValue({ id: "job-1", status: "REWORK", organizationId: "org-1" });

    const result = await requestRework("job-1", "Missing photo", "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockJobUpdateMany).not.toHaveBeenCalled();
    expect(mockVisitCreate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("creates no visit when a concurrent transition wins the race", async () => {
    asOps();
    mockJobFindFirst.mockResolvedValue({ id: "job-1", status: "SUBMITTED", organizationId: "org-1" });
    mockJobUpdateMany.mockResolvedValue({ count: 0 });

    const result = await requestRework("job-1", "Missing photo", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
    }
    expect(mockVisitCreate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });
});

describe("updateCheck under concurrent verification", () => {
  it("blocks an edit when the transactional re-read finds a locked job", async () => {
    asInstaller();
    // Stale pre-read: still ASSIGNED. Fresh transactional re-read: CLOSED
    // (an ops verification won the race after our pre-read).
    mockCheckFindFirst.mockResolvedValue({
      id: "check-1",
      jobId: "job-1",
      job: { id: "job-1", status: "ASSIGNED", organizationId: "org-1" },
    });
    mockJobFindFirst
      .mockResolvedValueOnce({ id: "job-1" }) // assignment check
      .mockResolvedValueOnce({ id: "job-1", status: "CLOSED" }); // tx re-read

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
      expect(result.message).toBe("Job is locked and cannot be edited");
    }
    expect(mockCheckUpdate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("tolerates losing the first-edit transition race (still succeeds)", async () => {
    asInstaller();
    mockCheckFindFirst.mockResolvedValue({
      id: "check-1",
      jobId: "job-1",
      job: { id: "job-1", status: "ASSIGNED", organizationId: "org-1" },
    });
    mockJobFindFirst.mockResolvedValue({ id: "job-1", status: "ASSIGNED" });
    mockCheckUpdate.mockResolvedValue({ id: "check-1" });
    // A concurrent first edit already moved ASSIGNED to IN_PROGRESS.
    mockJobUpdateMany.mockResolvedValue({ count: 0 });

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    expect(mockCheckUpdate).toHaveBeenCalled();
    expect(mockLogAudit).toHaveBeenCalled();
  });
});
