import { NextRequest } from "next/server";
import { updateCheck, submitJob } from "@/app/actions";
import { GET as viewPhoto } from "@/app/api/photos/view/route";
import { getServerSession, requireActionInstallerOrAbove } from "@/lib/server-auth";
import { verifyCsrfAction } from "@/lib/csrf";
import { prisma } from "@/lib/db";

jest.mock("next/headers", () => ({
  headers: jest.fn().mockResolvedValue(new Headers()),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/rate-limit", () => ({
  checkServerActionRateLimit: jest.fn().mockResolvedValue({ allowed: true, retryAfterSec: 0 }),
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
}));

jest.mock("@/lib/csrf", () => ({
  verifyCsrfAction: jest.fn(),
}));

jest.mock("@/lib/audit", () => ({
  logAudit: jest.fn().mockResolvedValue(undefined),
  summarizeCheckPatchForAudit: jest.fn().mockReturnValue({}),
}));

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/storage", () => ({
  isR2Configured: jest.fn().mockReturnValue(true),
  createPresignedViewUrl: jest.fn().mockResolvedValue("https://storage.example.com/signed"),
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn(),
  requireActionInstallerOrAbove: jest.fn(),
  requireActionOpsOrAdmin: jest.fn(),
  requireActionRole: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    checkItem: { findFirst: jest.fn() },
    job: { findFirst: jest.fn() },
    photoAsset: { findFirst: jest.fn() },
    user: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  },
}));

describe("SUBCONTRACTOR_MANAGER job & photo scoping (F-08)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (verifyCsrfAction as jest.Mock).mockResolvedValue(true);
    (requireActionInstallerOrAbove as jest.Mock).mockResolvedValue(undefined);
    (getServerSession as jest.Mock).mockResolvedValue({
      user: {
        id: "mgr-a",
        email: "mgr-a@org.test",
        name: "Manager A",
        role: "SUBCONTRACTOR_MANAGER",
        organizationId: "org-1",
        organizationSlug: "org-1",
      },
    });
  });

  it("blocks SUBCONTRACTOR_MANAGER A from updating a check on manager B's job", async () => {
    (prisma.checkItem.findFirst as jest.Mock).mockResolvedValue({
      id: "chk1234567890123456789012",
      jobId: "job-b",
      type: "BOOLEAN",
      job: { id: "job-b", organizationId: "org-1", installerName: "Manager B", status: "ASSIGNED" },
    });
    // verifyJobAssignment checks job.findFirst with installerName: "Manager A" -> null
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    const res = await updateCheck("chk1234567890123456789012", { done: true }, "valid-csrf");
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toBe("FORBIDDEN");
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("blocks SUBCONTRACTOR_MANAGER A from submitting manager B's job", async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    const res = await submitJob("job1234567890123456789012", "valid-csrf");
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toBe("FORBIDDEN");
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("blocks SUBCONTRACTOR_MANAGER A from viewing manager B's job photos", async () => {
    (prisma.photoAsset.findFirst as jest.Mock).mockResolvedValue({
      id: "photo-b",
      organizationId: "org-1",
      status: "CONFIRMED",
      objectKey: "org-1/job-b/chk-1/photo-b.jpg",
      filename: "photo-b.jpg",
      contentType: "image/jpeg",
      sizeBytes: 1024,
      checkItem: {
        job: { id: "job-b", organizationId: "org-1", installerName: "Manager B" },
      },
    });

    const res = await viewPhoto(
      new NextRequest("http://localhost:3000/api/photos/view?photoId=photo-b"),
    );
    expect(res.status).toBe(403);
  });

  it("allows SUBCONTRACTOR_MANAGER A to view photos on their own assigned job", async () => {
    (prisma.photoAsset.findFirst as jest.Mock).mockResolvedValue({
      id: "photo-a",
      organizationId: "org-1",
      status: "CONFIRMED",
      objectKey: "org-1/job-a/chk-1/photo-a.jpg",
      filename: "photo-a.jpg",
      contentType: "image/jpeg",
      sizeBytes: 1024,
      checkItem: {
        job: { id: "job-a", organizationId: "org-1", installerId: "mgr-a", installerName: "Manager A" },
      },
    });

    const res = await viewPhoto(
      new NextRequest("http://localhost:3000/api/photos/view?photoId=photo-a"),
    );
    expect(res.status).toBe(200);
  });
});
