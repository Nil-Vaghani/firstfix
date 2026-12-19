import { NextRequest } from "next/server";
import { GET as exportGet } from "./account/export/route";
import { POST as deleteAccountPost } from "./account/delete/route";
import { POST as deleteOrgPost } from "./organization/delete/route";
import { enforceDataRetention, parseRetentionDays } from "@/lib/retention";
import { getServerSession } from "@/lib/server-auth";
import { requireCsrf } from "@/lib/csrf";
import { deleteObject, isR2Configured } from "@/lib/storage";
import { prisma } from "@/lib/db";

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
  pruneRateLimitCounters: jest.fn().mockResolvedValue(0),
}));

jest.mock("@/lib/audit", () => ({
  logAudit: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/csrf", () => ({
  requireCsrf: jest.fn().mockReturnValue(null),
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn(),
}));

jest.mock("@/lib/storage", () => ({
  isR2Configured: jest.fn().mockReturnValue(true),
  deleteObject: jest.fn().mockResolvedValue(true),
  reconcilePhotoOrphans: jest.fn().mockResolvedValue({}),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    photoAsset: {
      findMany: jest.fn(),
      delete: jest.fn(),
    },
    checkItem: {
      updateMany: jest.fn(),
    },
    auditLog: {
      findMany: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    job: {
      findMany: jest.fn(),
    },
    session: {
      deleteMany: jest.fn(),
    },
    account: {
      deleteMany: jest.fn(),
    },
    verificationToken: {
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe("GDPR endpoints & retention (F-04)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (requireCsrf as jest.Mock).mockReturnValue(null);
    (isR2Configured as jest.Mock).mockReturnValue(true);
    (deleteObject as jest.Mock).mockResolvedValue(true);
    (prisma.$transaction as jest.Mock).mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return arg(prisma);
      return Promise.all(arg as Promise<unknown>[]);
    });
  });

  it("exports authenticated user data scoped to orgId without passwordHash", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { id: "u1", organizationId: "org1", role: "INSTALLER", name: "Alex" },
    });
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({
      id: "u1",
      email: "alex@org1.test",
      name: "Alex",
      role: "INSTALLER",
      status: "ACTIVE",
      organizationId: "org1",
      organization: { id: "org1", name: "Org 1", slug: "org-1" },
    });
    (prisma.photoAsset.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.auditLog.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.job.findMany as jest.Mock).mockResolvedValue([]);

    const res = await exportGet(new NextRequest("http://localhost:3000/api/account/export"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("firstfix-data-export.json");
    const json = JSON.parse(await res.text());
    expect(json.user.email).toBe("alex@org1.test");
    expect(json.user.passwordHash).toBeUndefined();
  });

  it("rejects account deletion when CSRF fails", async () => {
    (requireCsrf as jest.Mock).mockReturnValueOnce(
      new Response(JSON.stringify({ error: "Invalid CSRF token" }), { status: 403 }),
    );
    const res = await deleteAccountPost(
      new NextRequest("http://localhost:3000/api/account/delete", {
        method: "POST",
        body: JSON.stringify({ confirm: "DELETE" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("blocks non-admin from deleting another user", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { id: "u1", organizationId: "org1", role: "INSTALLER" },
    });
    const res = await deleteAccountPost(
      new NextRequest("http://localhost:3000/api/account/delete", {
        method: "POST",
        body: JSON.stringify({ targetUserId: "u2", confirm: "DELETE" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("anonymizes user row on self-service erasure and keeps PhotoAsset/AuditLog intact", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { id: "u1", organizationId: "org1", role: "INSTALLER" },
    });
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({
      id: "u1",
      email: "alex@org1.test",
      role: "INSTALLER",
      status: "ACTIVE",
      organizationId: "org1",
    });

    const res = await deleteAccountPost(
      new NextRequest("http://localhost:3000/api/account/delete", {
        method: "POST",
        body: JSON.stringify({ confirm: "DELETE" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "deleted-u1@redacted.invalid",
          name: "Deleted User",
          passwordHash: null,
          status: "INACTIVE",
          tokenVersion: { increment: 1 },
        }),
      }),
    );
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "USER_ERASE",
          entityId: "u1",
          metadata: { selfService: true, anonymized: true },
        }),
      }),
    );
  });

  it("requires ORG_ADMIN and matching confirmSlug for organization deletion, deleting storage first", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { id: "admin1", organizationId: "org1", role: "ORG_ADMIN" },
    });
    (prisma.organization.findUnique as jest.Mock).mockResolvedValue({
      id: "org1",
      slug: "org-1",
    });
    (prisma.photoAsset.findMany as jest.Mock).mockResolvedValue([
      { id: "p1", objectKey: "org1/job1/chk1/p1.jpg", tempObjectKey: null },
    ]);

    // Wrong slug -> 400
    const badSlug = await deleteOrgPost(
      new NextRequest("http://localhost:3000/api/organization/delete", {
        method: "POST",
        body: JSON.stringify({ confirmSlug: "wrong-slug" }),
      }),
    );
    expect(badSlug.status).toBe(400);

    // Storage failure -> 502 and DB org NOT deleted
    (deleteObject as jest.Mock).mockResolvedValueOnce(false);
    const storageFail = await deleteOrgPost(
      new NextRequest("http://localhost:3000/api/organization/delete", {
        method: "POST",
        body: JSON.stringify({ confirmSlug: "org-1" }),
      }),
    );
    expect(storageFail.status).toBe(502);
    expect(prisma.organization.delete).not.toHaveBeenCalled();

    // Success -> storage deleted then DB org deleted
    (deleteObject as jest.Mock).mockResolvedValueOnce(true);
    const ok = await deleteOrgPost(
      new NextRequest("http://localhost:3000/api/organization/delete", {
        method: "POST",
        body: JSON.stringify({ confirmSlug: "org-1" }),
      }),
    );
    expect(ok.status).toBe(200);
    expect(deleteObject).toHaveBeenCalledWith("org1/job1/chk1/p1.jpg");
    expect(prisma.organization.delete).toHaveBeenCalledWith({ where: { id: "org1" } });
  });

  it("enforces PHOTO_RETENTION_DAYS and AUDIT_LOG_RETENTION_DAYS when configured, and keeps forever when unset", async () => {
    expect(parseRetentionDays(undefined)).toBeNull();
    expect(parseRetentionDays("0")).toBeNull();
    expect(parseRetentionDays("30")).toBe(30);

    const noop = await enforceDataRetention({});
    expect(noop).toEqual({ prunedPhotos: 0, failedPhotos: 0, prunedAuditLogs: 0 });

    (prisma.photoAsset.findMany as jest.Mock).mockResolvedValue([
      { id: "old-p1", objectKey: "org1/j/c/old.jpg", tempObjectKey: null, checkItemId: "c1" },
    ]);
    (prisma.auditLog.deleteMany as jest.Mock).mockResolvedValue({ count: 5 });

    const removeFn = jest.fn().mockResolvedValue(true);
    const res = await enforceDataRetention(
      { PHOTO_RETENTION_DAYS: "90", AUDIT_LOG_RETENTION_DAYS: "365" },
      removeFn,
    );
    expect(removeFn).toHaveBeenCalledWith("org1/j/c/old.jpg");
    expect(res).toEqual({ prunedPhotos: 1, failedPhotos: 0, prunedAuditLogs: 5 });
  });
});
