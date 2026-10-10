import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, requireServerInstallerOrAbove, getServerOrgId, getServerUserId } from "@/lib/server-auth";
import { createPresignedUploadUrl, generateTempObjectKey, generateFinalObjectKey, validateFileUpload, isR2Configured } from "@/lib/storage";
import { requireCsrf, setCsrfCookie } from "@/lib/csrf";
import { PhotoStatus } from "@prisma/client";
import { withRateLimit } from "@/lib/rate-limit";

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

      // Verify job is editable
      const editableStatuses = ["ASSIGNED", "IN_PROGRESS", "REWORK"];
      if (!editableStatuses.includes(check.job.status)) {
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

      // Create PhotoAsset record in PENDING state with TEMP object key
      const tempObjectKey = generateTempObjectKey(orgId, check.jobId, checkId, filename);
      const finalObjectKey = generateFinalObjectKey(orgId, check.jobId, checkId, crypto.randomUUID(), filename);

      const photoAsset = await prisma.photoAsset.create({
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

      // Generate presigned PUT URL for TEMP key (5 minutes expiry)
      const uploadUrl = await createPresignedUploadUrl(tempObjectKey, contentType, 300);

      return NextResponse.json({
        uploadUrl,
        objectKey: tempObjectKey,
        finalObjectKey, // Client doesn't use this directly but server knows it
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