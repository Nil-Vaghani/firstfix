import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, hasInstallerOrAboveRole } from "@/lib/server-auth";
import { createPresignedUploadUrl, generateTempObjectKey, validateFileUpload, isR2Configured } from "@/lib/storage";
import { EDITABLE_STATUSES } from "@/lib/domain";
import { requireCsrf, setCsrfCookie } from "@/lib/csrf";
import { PhotoStatus } from "@prisma/client";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

/** True for Prisma unique-constraint violations (e.g. concurrent creates). */
function isUniqueConstraintError(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function POST(request: NextRequest) {
  return withRateLimit("upload-authorize", async (innerRequest: NextRequest) => {
    try {
      // CSRF: session-authenticated mutation — missing/invalid token is rejected.
      const csrfError = requireCsrf(innerRequest);
      if (csrfError) return csrfError;
      // Check R2 configuration
      if (!isR2Configured()) {
        return problemResponse({ status: 503, detail: "Photo storage not configured", instance: "/api/photos/upload-authorize" });
      }

      // Authentication & authorization
      const session = await getServerSession();
      if (!session) {
        return problemResponse({ status: 401, detail: "Unauthorized", instance: "/api/photos/upload-authorize" });
      }

      if (!hasInstallerOrAboveRole(session.user.role)) {
        return problemResponse({ status: 403, detail: "Forbidden", instance: "/api/photos/upload-authorize" });
      }

      const orgId = session.user.organizationId;
      const userId = session.user.id;

      // Parse request body
      let body: unknown;
      try {
        body = await innerRequest.json();
      } catch {
        return problemResponse({ status: 400, detail: "Invalid JSON payload", instance: "/api/photos/upload-authorize" });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return problemResponse({ status: 400, detail: "Invalid request payload", instance: "/api/photos/upload-authorize" });
      }

      const { checkId, contentType, fileSize, filename: rawFilename } = body as Record<string, unknown>;

      if (
        typeof checkId !== "string" ||
        !checkId ||
        typeof contentType !== "string" ||
        !contentType ||
        typeof fileSize !== "number" ||
        typeof rawFilename !== "string" ||
        !rawFilename
      ) {
        return problemResponse({ status: 400, detail: "Missing required fields: checkId, contentType, fileSize, filename", instance: "/api/photos/upload-authorize" });
      }

      const filename = rawFilename.replace(/[\r\n\0/\\]+/g, "_").trim().slice(0, 120);
      if (!filename) {
        return problemResponse({ status: 400, detail: "Invalid filename", instance: "/api/photos/upload-authorize" });
      }

      // Validate file type and size
      const validation = validateFileUpload({ type: contentType, size: fileSize });
      if (!validation.valid) {
        return problemResponse({ status: 400, detail: validation.error ?? "Invalid file upload", instance: "/api/photos/upload-authorize" });
      }

      // Verify check exists and belongs to user's organization
      const check = await prisma.checkItem.findFirst({
        where: {
          id: checkId,
          job: { organizationId: orgId },
        },
        include: { job: true },
      });

      if (!check) {
        return problemResponse({ status: 404, detail: "Check not found", instance: "/api/photos/upload-authorize" });
      }

      // Verify job is editable (authoritative rule — agrees with server actions)
      if (!(EDITABLE_STATUSES as readonly string[]).includes(check.job.status)) {
        return problemResponse({ status: 422, detail: "Job is locked and cannot be edited", instance: "/api/photos/upload-authorize" });
      }

      // Verify check is a PHOTO type
      if (check.type !== "PHOTO") {
        return problemResponse({ status: 400, detail: "Check is not a photo type", instance: "/api/photos/upload-authorize" });
      }

      // Check if check already has a confirmed photo
      if (check.photoId) {
        const existingPhoto = await prisma.photoAsset.findUnique({
          where: { id: check.photoId },
        });
        if (existingPhoto?.status === "CONFIRMED") {
          return problemResponse({ status: 409, detail: "Check already has a confirmed photo", instance: "/api/photos/upload-authorize" });
        }
      }

      // Verify installer is assigned to this job (immutable installerId check)
      const userRole = session.user.role;
      if (userRole === "INSTALLER" || userRole === "SUBCONTRACTOR_MANAGER") {
        if (!check.job.installerId || check.job.installerId !== userId) {
          return problemResponse({ status: 403, detail: "You are not assigned to this job", instance: "/api/photos/upload-authorize" });
        }
      }

      // Create (or reuse) the PhotoAsset record in PENDING state with a fresh
      // TEMP object key. Retrying authorization while an attempt is PENDING —
      // or after a FAILED attempt — resets the same row instead of creating a
      // second one, so the unique checkItemId constraint can never surface as
      // an uncaught 500 and no orphan attempt accumulates.
      const tempObjectKey = generateTempObjectKey(orgId, check.jobId, checkId, filename, contentType);

      let photoAsset;
      const existingAsset = await prisma.photoAsset.findFirst({
        where: { checkItemId: check.id, organizationId: orgId },
      });
      if (existingAsset) {
        photoAsset = await prisma.photoAsset.update({
          where: { id: existingAsset.id },
          data: {
            jobId: check.jobId,
            uploadedById: userId,
            objectKey: tempObjectKey, // Store temp key for upload
            tempObjectKey, // retained so the reconciler can clean leftovers
            filename,
            contentType,
            sizeBytes: 0, // Will be updated on confirmation
            status: PhotoStatus.PENDING,
            uploadedAt: null,
            confirmedAt: null,
          },
        });
      } else {
        try {
          photoAsset = await prisma.photoAsset.create({
            data: {
              organizationId: orgId,
              jobId: check.jobId,
              checkItemId: check.id,
              uploadedById: userId,
              objectKey: tempObjectKey, // Store temp key for upload
              tempObjectKey, // retained so the reconciler can clean leftovers
              filename,
              contentType,
              sizeBytes: 0, // Will be updated on confirmation
              status: PhotoStatus.PENDING,
            },
          });
        } catch (error) {
          // Lost a create race with a concurrent authorization for the same
          // check: fall back to resetting the winner's row (deliberate 200
          // with the same photoId, never an uncaught P2002 500).
          if (!isUniqueConstraintError(error)) throw error;
          const winner = await prisma.photoAsset.findFirst({
            where: { checkItemId: check.id, organizationId: orgId },
          });
          if (!winner) throw error;
          photoAsset = await prisma.photoAsset.update({
            where: { id: winner.id },
            data: {
              jobId: check.jobId,
              uploadedById: userId,
              objectKey: tempObjectKey,
              tempObjectKey,
              filename,
              contentType,
              sizeBytes: 0,
              status: PhotoStatus.PENDING,
              uploadedAt: null,
              confirmedAt: null,
            },
          });
        }
      }

      // Generate presigned PUT URL for TEMP key (5 minutes expiry, exact byte length bound)
      const uploadUrl = await createPresignedUploadUrl(tempObjectKey, contentType, 300, fileSize);

      // The response carries only the presigned upload URL and ids. Storage
      // object keys (temp or final) are never exposed: the client uploads to
      // the URL and references the asset by photoId from here on.
      return NextResponse.json({
        uploadUrl,
        photoId: photoAsset.id,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      });
    } catch (error) {
      logger.error("photos.upload_authorize_failed", { error });
      return problemResponse({ status: 500, detail: "Failed to create upload authorization", instance: "/api/photos/upload-authorize" });
    }
  }, { limit: 20, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET() {
  // Bootstrap the CSRF double-submit cookie for subsequent mutations.
  const response = new NextResponse(null, { status: 200 });
  setCsrfCookie(response);
  return response;
}