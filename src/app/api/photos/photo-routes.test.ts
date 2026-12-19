/**
 * Phase 7.5C regression tests — photo failure/retry handling at the route
 * layer (mocked persistence, Auth.js session, storage and rate limiting).
 *
 * - Re-authorizing while an asset is PENDING reuses the row (no P2002 500);
 *   a create race falls back to the winner (deliberate 200, never 500).
 * - A storage outage answers 503 and never marks the asset FAILED; a missing
 *   object answers 404 retryable; only definitive content violations mark FAILED.
 * - Re-confirming CONFIRMED is an idempotent success; lost races answer 409.
 * - No API response leaks storage object keys, credentials or cross-org data.
 * - CSRF, organization isolation and assignment rules stay intact.
 *
 * Storage itself (R2) stays disabled: the outage/invalid distinction inside
 * `src/lib/storage.ts` is covered by `src/lib/storage-errors.test.ts` with
 * pure unit tests; live R2 verification is explicitly out of scope here.
 */
jest.mock("next/server", () => {
  const actual = jest.requireActual("next/server");
  return actual;
});

jest.mock("@/lib/db", () => ({
  prisma: {
    checkItem: { findFirst: jest.fn(), update: jest.fn() },
    photoAsset: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    user: { findUnique: jest.fn() },
    job: { update: jest.fn() },
    visit: { create: jest.fn() },
    auditLog: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/lib/server-auth", () => {
  const enums = jest.requireActual("@/lib/enums");
  return {
    getServerSession: jest.fn(),
    hasInstallerOrAboveRole: enums.hasInstallerOrAboveRole,
    getServerOrgId: jest.fn(),
    getServerUserId: jest.fn(),
  };
});

jest.mock("@/lib/csrf", () => ({
  requireCsrf: jest.fn(),
  setCsrfCookie: jest.fn(),
}));

jest.mock("@/lib/rate-limit", () => ({
  // Pass the inner handler straight through (no throttling in tests).
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
}));

jest.mock("@/lib/storage", () => {
  class StorageUnavailableError extends Error {
    constructor(message = "Photo storage temporarily unavailable") {
      super(message);
      this.name = "StorageUnavailableError";
    }
  }
  return {
    StorageUnavailableError,
    createPresignedUploadUrl: jest.fn(),
    generateTempObjectKey: jest.fn(),
    validateFileUpload: jest.fn(),
    isR2Configured: jest.fn().mockReturnValue(true),
    verifyUploadedObject: jest.fn(),
    validateObjectSize: jest.fn(),
    promoteToFinalKey: jest.fn(),
    deleteTempObject: jest.fn(),
    deleteObject: jest.fn(),
    buildFinalObjectKey: jest.fn(),
  };
});

import { NextRequest } from "next/server";
import { POST as authorize } from "./upload-authorize/route";
import { POST as confirm } from "./confirm/route";
import { DELETE as removePhoto } from "./[id]/route";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { requireCsrf } from "@/lib/csrf";
import {
  StorageUnavailableError,
  verifyUploadedObject,
  validateObjectSize,
  promoteToFinalKey,
  deleteTempObject,
  deleteObject,
  createPresignedUploadUrl,
  generateTempObjectKey,
  validateFileUpload,
} from "@/lib/storage";

const mockSession = getServerSession as jest.Mock;
const mockRequireCsrf = requireCsrf as jest.Mock;

const installerSession = {
  user: {
    id: "user-1",
    email: "installer@example.com",
    name: "Installer One",
    role: "INSTALLER",
    organizationId: "org-1",
    organizationSlug: "demo",
  },
  expires: new Date(Date.now() + 3600_000).toISOString(),
};

function postBody(body: unknown): NextRequest {
  return { json: async () => body } as unknown as NextRequest;
}

function leakedKeys(body: Record<string, unknown>): string[] {
  return Object.keys(body).filter((k) => /objectkey|tempobject|secret|credential|signature/i.test(k));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.mockResolvedValue(installerSession);
  mockRequireCsrf.mockReturnValue(null);
  (validateFileUpload as jest.Mock).mockReturnValue({ valid: true });
  (generateTempObjectKey as jest.Mock).mockReturnValue("org-1/job-1/check-1/temp/fresh.jpg");
  (createPresignedUploadUrl as jest.Mock).mockResolvedValue("https://upload.example/put");
  (prisma.user.findUnique as unknown as jest.Mock).mockResolvedValue({ name: "Installer One" });
  (prisma.$transaction as unknown as jest.Mock).mockImplementation(async (cb: unknown) =>
    typeof cb === "function" ? (cb as (tx: unknown) => unknown)(prisma) : cb,
  );
});

function photoCheck(overrides = {}) {
  return {
    id: "check-1",
    jobId: "job-1",
    type: "PHOTO",
    photoId: null,
    job: { id: "job-1", status: "IN_PROGRESS", organizationId: "org-1", installerId: "user-1", installerName: "Installer One" },
    ...overrides,
  };
}

function pendingAsset(overrides = {}) {
  return {
    id: "photo-1",
    organizationId: "org-1",
    jobId: "job-1",
    checkItemId: "check-1",
    uploadedById: "user-1",
    objectKey: "org-1/job-1/check-1/temp/pending.jpg",
    tempObjectKey: "org-1/job-1/check-1/temp/pending.jpg",
    filename: "a.jpg",
    status: "PENDING",
    checkItem: {
      id: "check-1",
      jobId: "job-1",
      job: { id: "job-1", status: "IN_PROGRESS", organizationId: "org-1", installerId: "user-1", installerName: "Installer One" },
    },
    ...overrides,
  };
}

describe("upload-authorize retry behavior", () => {
  const body = { checkId: "check-1", contentType: "image/jpeg", fileSize: 1000, filename: "a.jpg" };

  it("reuses a PENDING asset (same photoId, no duplicate row, no leaked keys)", async () => {
    (prisma.checkItem.findFirst as unknown as jest.Mock).mockResolvedValue(photoCheck());
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue({ ...pendingAsset(), status: "PENDING" });
    (prisma.photoAsset.update as unknown as jest.Mock).mockResolvedValue({ id: "photo-1" });

    const res = await authorize(postBody(body));
    const data = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(data.photoId).toBe("photo-1");
    expect(data.uploadUrl).toBe("https://upload.example/put");
    expect(prisma.photoAsset.create).not.toHaveBeenCalled();
    expect(prisma.photoAsset.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "photo-1" } }),
    );
    expect(leakedKeys(data)).toEqual([]);
    expect(data).not.toHaveProperty("finalObjectKey");
  });

  it("survives a concurrent-create P2002 race with a deliberate 200 (never 500)", async () => {
    (prisma.checkItem.findFirst as unknown as jest.Mock).mockResolvedValue(photoCheck());
    (prisma.photoAsset.findFirst as unknown as jest.Mock)
      .mockResolvedValueOnce(null) // no existing row at first look
      .mockResolvedValueOnce({ id: "photo-winner", status: "PENDING" }); // race winner
    (prisma.photoAsset.create as unknown as jest.Mock).mockRejectedValue({ code: "P2002" });
    (prisma.photoAsset.update as unknown as jest.Mock).mockResolvedValue({ id: "photo-winner" });

    const res = await authorize(postBody(body));
    const data = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(data.photoId).toBe("photo-winner");
    expect(leakedKeys(data)).toEqual([]);
  });

  it("keeps the confirmed-photo conflict as a deliberate 409", async () => {
    (prisma.checkItem.findFirst as unknown as jest.Mock).mockResolvedValue(photoCheck({ photoId: "photo-1" }));
    (prisma.photoAsset.findUnique as unknown as jest.Mock).mockResolvedValue({ id: "photo-1", status: "CONFIRMED" });

    const res = await authorize(postBody(body));

    expect(res.status).toBe(409);
    expect(prisma.photoAsset.create).not.toHaveBeenCalled();
    expect(prisma.photoAsset.update).not.toHaveBeenCalled();
  });
});

describe("confirm outage versus invalid content", () => {
  const body = { photoId: "photo-1" };

  it("answers 503 on storage outage without marking FAILED", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(pendingAsset());
    (verifyUploadedObject as jest.Mock).mockRejectedValue(new StorageUnavailableError());

    const res = await confirm(postBody(body));

    expect(res.status).toBe(503);
    expect(prisma.photoAsset.update).not.toHaveBeenCalled();
  });

  it("answers 404 for a missing object without marking FAILED", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(pendingAsset());
    (verifyUploadedObject as jest.Mock).mockResolvedValue(null);

    const res = await confirm(postBody(body));

    expect(res.status).toBe(404);
    expect(prisma.photoAsset.update).not.toHaveBeenCalled();
  });

  it("marks FAILED only for definitive content violations (oversize)", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(pendingAsset());
    (verifyUploadedObject as jest.Mock).mockResolvedValue({ contentType: "image/jpeg", sizeBytes: 100 });
    (validateObjectSize as jest.Mock).mockResolvedValue({ valid: false, error: "File too large. Maximum size: 5.0MB" });

    const res = await confirm(postBody(body));

    expect(res.status).toBe(400);
    expect(prisma.photoAsset.update).toHaveBeenCalledWith({
      where: { id: "photo-1" },
      data: { status: "FAILED" },
    });
  });

  it("treats re-confirming CONFIRMED as an idempotent success", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue({
      ...pendingAsset(),
      status: "CONFIRMED",
    });

    const res = await confirm(postBody(body));
    const data = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(data).toMatchObject({ success: true, photoId: "photo-1", checkId: "check-1" });
    expect(verifyUploadedObject).not.toHaveBeenCalled();
    expect(leakedKeys(data)).toEqual([]);
  });

  it("answers 409 when a concurrent cleanup wins the confirm race", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(pendingAsset());
    (verifyUploadedObject as jest.Mock).mockResolvedValue({ contentType: "image/jpeg", sizeBytes: 100 });
    (validateObjectSize as jest.Mock).mockResolvedValue({
      valid: true,
      metadata: { contentType: "image/jpeg", sizeBytes: 100 },
    });
    (promoteToFinalKey as jest.Mock).mockResolvedValue(true);
    (deleteTempObject as jest.Mock).mockResolvedValue(true);
    (prisma.photoAsset.updateMany as unknown as jest.Mock).mockResolvedValue({ count: 0 });

    const res = await confirm(postBody(body));

    expect(res.status).toBe(409);
  });

  it("keeps CSRF and organization isolation intact", async () => {
    mockRequireCsrf.mockReturnValueOnce({ status: 403 } as unknown as Response);
    const csrfRes = await confirm(postBody(body));
    expect(csrfRes.status).toBe(403);

    mockRequireCsrf.mockReturnValue(null);
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(null);
    const orgRes = await confirm(postBody(body));
    expect(orgRes.status).toBe(404);
  });
});

describe("photo deletion responses", () => {
  it("returns success without storage keys", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(pendingAsset());
    (deleteObject as jest.Mock).mockResolvedValue(true);

    const res = await removePhoto({} as NextRequest, { params: Promise.resolve({ id: "photo-1" }) });
    const data = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(data).toEqual({ success: true });
    expect(JSON.stringify(data)).not.toContain("temp/");
  });

  it("allows an assigned installer to remove their own CONFIRMED photo on an editable job", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(
      pendingAsset({
        status: "CONFIRMED",
        objectKey: "org-1/job-1/check-1/final/photo-1.jpg",
        tempObjectKey: null,
        checkItem: {
          id: "check-1",
          jobId: "job-1",
          job: { id: "job-1", status: "REWORK", organizationId: "org-1", installerId: "user-1", installerName: "Installer One" },
        },
      }),
    );
    (deleteObject as jest.Mock).mockResolvedValue(true);

    const res = await removePhoto({} as NextRequest, { params: Promise.resolve({ id: "photo-1" }) });

    expect(res.status).toBe(200);
    expect(deleteObject).toHaveBeenCalledWith("org-1/job-1/check-1/final/photo-1.jpg");
    expect(prisma.checkItem.update).toHaveBeenCalledWith({
      where: { id: "check-1" },
      data: { photoId: null, done: false, photoData: null },
    });
    expect(prisma.photoAsset.delete).toHaveBeenCalledWith({ where: { id: "photo-1" } });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "DELETE_PHOTO", entity: "PhotoAsset", entityId: "photo-1" }),
      }),
    );
  });

  it("blocks deleting another installer's photo with 403", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(
      pendingAsset({ uploadedById: "other-user", status: "CONFIRMED" }),
    );

    const res = await removePhoto({} as NextRequest, { params: Promise.resolve({ id: "photo-1" }) });

    expect(res.status).toBe(403);
    expect(deleteObject).not.toHaveBeenCalled();
  });

  it("blocks deleting a photo on a locked (SUBMITTED/CLOSED) job even for ORG_ADMIN", async () => {
    mockSession.mockResolvedValueOnce({
      user: {
        id: "admin-1",
        email: "admin@example.com",
        name: "Admin One",
        role: "ORG_ADMIN",
        organizationId: "org-1",
        organizationSlug: "demo",
      },
      expires: new Date(Date.now() + 3600_000).toISOString(),
    });
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(
      pendingAsset({
        status: "CONFIRMED",
        checkItem: {
          id: "check-1",
          jobId: "job-1",
          job: { id: "job-1", status: "SUBMITTED", organizationId: "org-1", installerName: "Installer One" },
        },
      }),
    );

    const res = await removePhoto({} as NextRequest, { params: Promise.resolve({ id: "photo-1" }) });

    expect(res.status).toBe(422);
    expect(deleteObject).not.toHaveBeenCalled();
  });

  it("keeps database record and returns 502 if R2 object deletion fails", async () => {
    (prisma.photoAsset.findFirst as unknown as jest.Mock).mockResolvedValue(
      pendingAsset({ status: "CONFIRMED" }),
    );
    (deleteObject as jest.Mock).mockResolvedValue(false);

    const res = await removePhoto({} as NextRequest, { params: Promise.resolve({ id: "photo-1" }) });

    expect(res.status).toBe(502);
    expect(prisma.photoAsset.delete).not.toHaveBeenCalled();
  });
});

describe("photo route RBAC enforcement", () => {
  const viewerSession = {
    user: {
      id: "viewer-1",
      email: "viewer@example.com",
      name: "Viewer One",
      role: "VIEWER",
      organizationId: "org-1",
      organizationSlug: "demo",
    },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  };

  it("returns 403 JSON (never 500) for VIEWER on upload-authorize, confirm, and delete", async () => {
    mockSession.mockResolvedValue(viewerSession);

    const authRes = await authorize(
      postBody({ checkId: "check-1", contentType: "image/jpeg", fileSize: 1000, filename: "a.jpg" }),
    );
    expect(authRes.status).toBe(403);
    expect(await authRes.json()).toMatchObject({ status: 403, detail: "Forbidden", error: "Forbidden" });

    const confirmRes = await confirm(postBody({ photoId: "photo-1" }));
    expect(confirmRes.status).toBe(403);
    expect(await confirmRes.json()).toMatchObject({ status: 403, detail: "Forbidden", error: "Forbidden" });

    const deleteRes = await removePhoto({} as NextRequest, { params: Promise.resolve({ id: "photo-1" }) });
    expect(deleteRes.status).toBe(403);
    expect(await deleteRes.json()).toMatchObject({ status: 403, detail: "Forbidden", error: "Forbidden" });
  });
});
