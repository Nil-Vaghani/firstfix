/**
 * Phase 7.5A regression tests — server enforcement of the authoritative
 * editable-status rule across every job status (updateCheck).
 *
 * ASSIGNED, IN_PROGRESS and REWORK accept check edits (REWORK re-enables the
 * rework loop: edit → resubmit); SUBMITTED, VERIFIED and CLOSED are locked.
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
  verifyCsrfAction: jest.fn().mockResolvedValue(true),
}));

jest.mock("@/lib/audit", () => {
  const actual = jest.requireActual("@/lib/audit");
  return { ...actual, logAudit: jest.fn().mockResolvedValue(undefined) };
});

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn().mockResolvedValue({
    user: {
      id: "user-1",
      email: "installer@example.com",
      name: "Installer One",
      role: "INSTALLER",
      organizationId: "org-1",
      organizationSlug: "demo",
    },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  }),
  requireActionInstallerOrAbove: jest.fn().mockResolvedValue({}),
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

import { updateCheck } from "./actions";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";

const mockCheckFindFirst = prisma.checkItem.findFirst as unknown as jest.Mock;
const mockCheckUpdate = prisma.checkItem.update as unknown as jest.Mock;
const mockJobFindFirst = prisma.job.findFirst as unknown as jest.Mock;
const mockJobUpdateMany = prisma.job.updateMany as unknown as jest.Mock;
const mockLogAudit = logAudit as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.$transaction as unknown as jest.Mock).mockImplementation(async (cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  mockJobUpdateMany.mockResolvedValue({ count: 1 });
  mockCheckUpdate.mockResolvedValue({ id: "check-1" });
});

function attemptEditAtStatus(status: string) {
  mockCheckFindFirst.mockResolvedValue({
    id: "check-1",
    jobId: "job-1",
    job: { id: "job-1", status, organizationId: "org-1" },
  });
  // Assignment lookup + transactional state re-read.
  mockJobFindFirst.mockResolvedValue({ id: "job-1", status });
  return updateCheck("check-1", { done: true }, "csrf-token");
}

describe("updateCheck across every job status", () => {
  it.each(["ASSIGNED", "IN_PROGRESS", "REWORK"])("allows check edits while %s", async (status) => {
    const result = await attemptEditAtStatus(status);

    expect(result).toEqual({ success: true, data: null });
    expect(mockCheckUpdate).toHaveBeenCalled();
    expect(mockLogAudit).toHaveBeenCalled();
  });

  it.each(["SUBMITTED", "VERIFIED", "CLOSED"])("locks check edits while %s", async (status) => {
    const result = await attemptEditAtStatus(status);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("INVALID_STATE");
      expect(result.message).toBe("Job is locked and cannot be edited");
    }
    expect(mockCheckUpdate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });
});
