/**
 * Phase 7.2 regression tests — installer organization isolation on mutations.
 *
 * Proves `verifyJobAssignment` in `src/app/actions.ts` enforces the
 * organization boundary from the Auth.js session (never client input):
 *
 * - same-organization assigned job still succeeds (no regression)
 * - cross-organization job ID with a matching installerName is rejected
 * - cross-org and unassigned-same-org rejections are indistinguishable
 *   (same generic FORBIDDEN message — no existence oracle)
 * - every installer assignment lookup is scoped by organizationId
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
    job: { findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    photoAsset: { findFirst: jest.fn() },
    visit: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { updateCheck, submitJob } from "./actions";
import { getServerSession, requireActionInstallerOrAbove } from "@/lib/server-auth";
import { prisma } from "@/lib/db";
import { verifyCsrfAction } from "@/lib/csrf";
import { logAudit } from "@/lib/audit";

const mockGetServerSession = getServerSession as jest.Mock;
const mockRequireInstaller = requireActionInstallerOrAbove as jest.Mock;
const mockVerifyCsrf = verifyCsrfAction as jest.Mock;
const mockLogAudit = logAudit as jest.Mock;

const mockCheckFindFirst = prisma.checkItem.findFirst as unknown as jest.Mock;
const mockCheckUpdate = prisma.checkItem.update as unknown as jest.Mock;
const mockJobFindFirst = prisma.job.findFirst as unknown as jest.Mock;
const mockJobUpdate = prisma.job.update as unknown as jest.Mock;

// Authenticated installer in org-1. The cross-org job below deliberately
// reuses the same installer display name — names are not globally unique,
// so installerName alone must never authorize access.
function sessionOrg1() {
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

beforeEach(() => {
  jest.clearAllMocks();
  mockVerifyCsrf.mockResolvedValue(true);
  mockLogAudit.mockResolvedValue(undefined);
  mockRequireInstaller.mockResolvedValue(sessionOrg1());
  mockGetServerSession.mockResolvedValue(sessionOrg1());
  (prisma.$transaction as unknown as jest.Mock).mockImplementation(async (cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  (prisma.job.updateMany as unknown as jest.Mock).mockResolvedValue({ count: 1 });
});

describe("installer organization isolation (mutations)", () => {
  it("still authorizes a same-organization assigned job", async () => {
    mockCheckFindFirst.mockResolvedValue({
      id: "check-1",
      jobId: "job-own",
      job: { id: "job-own", status: "ASSIGNED", organizationId: "org-1" },
    });
    // Assignment lookup and transactional state re-read scoped to org-1 + installerId.
    mockJobFindFirst.mockImplementation(async (args: { where: Record<string, unknown> }) => {
      if (args.where.organizationId !== "org-1") return null;
      if (args.where.installerId !== undefined && args.where.installerId !== "user-installer-1") {
        return null;
      }
      return { id: "job-own", status: "ASSIGNED" };
    });
    mockCheckUpdate.mockResolvedValue({ id: "check-1" });
    mockJobUpdate.mockResolvedValue({ id: "job-own" });

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    // The assignment lookup carried the session organization + immutable user.id.
    expect(mockJobFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: "org-1", installerId: "user-installer-1" }),
      }),
    );
    expect(mockLogAudit).toHaveBeenCalled();
  });

  it("rejects a cross-organization job ID in assignment verification (submitJob)", async () => {
    // submitJob runs verifyJobAssignment BEFORE the org-scoped fetch, so this
    // directly exercises the assignment boundary: same installerName, other org.
    mockJobFindFirst.mockImplementation(async (args: { where: Record<string, unknown> }) => {
      // Fake DB: job-x lives in org-2; an org-1-scoped lookup finds nothing.
      if (args.where.organizationId === "org-1") return null;
      return { id: "job-x" };
    });

    const result = await submitJob("job-x", "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("FORBIDDEN");
      expect(result.message).toBe("You are not assigned to this job");
    }
    expect(mockJobUpdate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
    expect(mockJobFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: "org-1" }),
      }),
    );
  });

  it("blocks two same-name installers in the same org from accessing or mutating each other's jobs", async () => {
    // Job belongs to installer-2 (who also happens to be named "Installer One") in org-1
    mockCheckFindFirst.mockResolvedValue({
      id: "check-2",
      jobId: "job-installer-2",
      job: { id: "job-installer-2", status: "ASSIGNED", organizationId: "org-1", installerId: "user-installer-2", installerName: "Installer One" },
    });
    mockJobFindFirst.mockImplementation(async (args: { where: Record<string, unknown> }) => {
      if (args.where.id === "job-installer-2" && args.where.installerId === "user-installer-2" && args.where.organizationId === "org-1") {
        return { id: "job-installer-2", status: "ASSIGNED" };
      }
      return null;
    });

    const updateRes = await updateCheck("check-2", { done: true }, "csrf-token");
    expect(updateRes.success).toBe(false);
    if (!updateRes.success) expect(updateRes.error).toBe("FORBIDDEN");

    const submitRes = await submitJob("job-installer-2", "csrf-token");
    expect(submitRes.success).toBe(false);
    if (!submitRes.success) expect(submitRes.error).toBe("FORBIDDEN");
    expect(mockJobUpdate).not.toHaveBeenCalled();
  });

  it("does not orphan assigned jobs when an installer's display name is renamed", async () => {
    // Session user has renamed their display name, but user.id remains "user-installer-1"
    mockGetServerSession.mockResolvedValue({
      user: {
        id: "user-installer-1",
        email: "installer@example.com",
        name: "Renamed Installer",
        role: "INSTALLER",
        organizationId: "org-1",
        organizationSlug: "demo",
      },
      expires: new Date(Date.now() + 3600_000).toISOString(),
    });
    mockCheckFindFirst.mockResolvedValue({
      id: "check-1",
      jobId: "job-own",
      job: { id: "job-own", status: "ASSIGNED", organizationId: "org-1", installerId: "user-installer-1", installerName: "Installer One" },
    });
    mockJobFindFirst.mockImplementation(async (args: { where: Record<string, unknown> }) => {
      if (args.where.organizationId !== "org-1") return null;
      if (args.where.installerId !== undefined && args.where.installerId !== "user-installer-1") {
        return null;
      }
      return { id: "job-own", status: "ASSIGNED" };
    });
    mockCheckUpdate.mockResolvedValue({ id: "check-1" });

    const res = await updateCheck("check-1", { done: true }, "csrf-token");
    expect(res).toEqual({ success: true, data: null });
  });

  it("rejects cross-org and unassigned same-org identically (no existence oracle)", async () => {
    mockJobFindFirst.mockResolvedValue(null); // nothing matches the org-scoped lookup

    const crossOrg = await submitJob("job-other-org", "csrf-token");
    const unassigned = await submitJob("job-same-org-unassigned", "csrf-token");

    expect(crossOrg).toEqual(unassigned);
    expect(crossOrg.success).toBe(false);
    if (!crossOrg.success) {
      expect(crossOrg.error).toBe("FORBIDDEN");
    }
    // Neither response discloses which organization (if any) holds the ID.
    const body = JSON.stringify(crossOrg);
    expect(body).not.toContain("org-2");
    expect(body).not.toContain("organization");
  });

  it("rejects updateCheck when the assignment lookup finds no same-org job", async () => {
    mockCheckFindFirst.mockResolvedValue({
      id: "check-1",
      jobId: "job-x",
      job: { id: "job-x", status: "IN_PROGRESS", organizationId: "org-1" },
    });
    mockJobFindFirst.mockResolvedValue(null); // org-scoped assignment miss

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("FORBIDDEN");
    }
    expect(mockCheckUpdate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
    expect(mockJobFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "job-x", organizationId: "org-1" }),
      }),
    );
  });

  it("never consults client-supplied organization IDs", async () => {
    // The mutation signatures accept no organization argument at all; the
    // only organization in play comes from the mocked Auth.js session.
    // A hostile org value smuggled inside the patch is rejected by validation
    // before any authorization runs.
    mockCheckFindFirst.mockResolvedValue({
      id: "check-1",
      jobId: "job-own",
      job: { id: "job-own", status: "ASSIGNED", organizationId: "org-1" },
    });
    mockJobFindFirst.mockResolvedValue({ id: "job-own" });

    const result = await updateCheck(
      "check-1",
      { done: true, organizationId: "org-evil" } as unknown as { done: boolean },
      "csrf-token",
    );

    expect(result.success).toBe(false);
    expect(mockCheckUpdate).not.toHaveBeenCalled();
  });
});
