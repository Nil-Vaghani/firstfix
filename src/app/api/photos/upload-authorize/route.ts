import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, requireServerInstallerOrAbove, getServerOrgId, getServerUserId } from "@/lib/server-auth";
import { createPresignedUploadUrl, generateTempObjectKey, validateFileUpload, isR2Configured } from "@/lib/storage";
import { EDITABLE_STATUSES } from "@/lib/domain";
import { requireCsrf, setCsrfCookie } from "@/lib/csrf";
import { PhotoStatus } from "@prisma/client";
import { withRateLimit } from "@/lib/rate-limit";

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

      await requireServerInstallerOrAbove();

      const orgId = session.user.organizationId;
      const userId = session.user.id;

      // Parse request body
      const body = await innerRequest.json();
      const { checkId, contentType, fileSize, filename } = body;

      if (!checkId || !contentType || !fileSize || !filename) {
        return NextResponse.json({ error: "Missing required fields: checkId, contentType, fileSize, filename" }, { status: 400 });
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
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true },
        });
        if (!user?.name || check.job.installerName !== user.name) {
          return NextResponse.json({ error: "You are not assigned to this job" }, { status: 403 });
        }
      }

      // Create (or reuse) the PhotoAsset record in PENDING state with a fresh
      // TEMP object key. Retrying authorization while an attempt is PENDING —
      // or after a FAILED attempt — resets the same row instead of creating a
      // second one, so the unique checkItemId constraint can never surface as
      // an uncaught 500 and no orphan attempt accumulates.
      const tempObjectKey = generateTempObjectKey(orgId, check.jobId, checkId, filename);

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

      // Generate presigned PUT URL for TEMP key (5 minutes expiry)
      const uploadUrl = await createPresignedUploadUrl(tempObjectKey, contentType, 300);

      // The response carries only the presigned upload URL and ids. Storage
      // object keys (temp or final) are never exposed: the client uploads to
      // the URL and references the asset by photoId from here on.
      return NextResponse.json({
        uploadUrl,
        photoId: photoAsset.id,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      });
    } catch (error) {
      console.error("[UploadAuthorize] Error:", error);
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