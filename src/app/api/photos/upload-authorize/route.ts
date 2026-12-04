import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, hasInstallerOrAboveRole } from "@/lib/server-auth";
import { createPresignedUploadUrl, generateTempObjectKey, validateFileUpload, isR2Configured } from "@/lib/storage";
import { EDITABLE_STATUSES } from "@/lib/domain";
import { requireCsrf, setCsrfCookie } from "@/lib/csrf";
import { PhotoStatus } from "@prisma/client";
import { withRateLimit } from "@/lib/rate-limit";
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
        return NextResponse.json({ error: "Photo storage not configured" }, { status: 503 });
      }

      // Authentication & authorization
      const session = await getServerSession();
      if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      if (!hasInstallerOrAboveRole(session.user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const orgId = session.user.organizationId;
      const userId = session.user.id;

      // Parse request body
      let body: unknown;
      try {
        body = await innerRequest.json();
      } catch {
        return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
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
        return NextResponse.json({ error: "Missing required fields: checkId, contentType, fileSize, filename" }, { status: 400 });
      }

      const filename = rawFilename.replace(/[\r\n\0/\\]+/g, "_").trim().slice(0, 120);
      if (!filename) {
        return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
      }

      // Validate file type and size
      const validation = validateFileUpload({ type: contentType, size: fileSize });
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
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
        return NextResponse.json({ error: "Check not found" }, { status: 404 });
      }

      // Verify job is editable (authoritative rule — agrees with server actions)
      if (!(EDITABLE_STATUSES as readonly string[]).includes(check.job.status)) {
        return NextResponse.json({ error: "Job is locked and cannot be edited" }, { status: 422 });
      }

      // Verify check is a PHOTO type
      if (check.type !== "PHOTO") {
        return NextResponse.json({ error: "Check is not a photo type" }, { status: 400 });
      }

      // Check if check already has a confirmed photo
      if (check.photoId) {
        const existingPhoto = await prisma.photoAsset.findUnique({
          where: { id: check.photoId },
        });
        if (existingPhoto?.status === "CONFIRMED") {
          return NextResponse.json({ error: "Check already has a confirmed photo" }, { status: 409 });
        }
      }

      // Verify installer is assigned to this job (resource-level authorization)
      const userRole = session.user.role;
      if (userRole === "INSTALLER" || userRole === "SUBCONTRACTOR_MANAGER") {
        let userName = session.user.name;
        if (!userName) {
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { name: true },
          });
          userName = user?.name ?? null;
        }
        if (!userName || check.job.installerName !== userName) {
          return NextResponse.json({ error: "You are not assigned to this job" }, { status: 403 });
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
      return NextResponse.json({ error: "Failed to create upload authorization" }, { status: 500 });
    }
  }, { limit: 20, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET() {
  // Bootstrap the CSRF double-submit cookie for subsequent mutations.
  const response = new NextResponse(null, { status: 200 });
  setCsrfCookie(response);
  return response;
}