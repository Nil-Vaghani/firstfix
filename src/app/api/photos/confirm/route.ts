import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, requireServerInstallerOrAbove, getServerOrgId, getServerUserId } from "@/lib/server-auth";
import { verifyUploadedObject, promoteToFinalKey, deleteTempObject, isR2Configured, validateObjectSize, buildFinalObjectKey } from "@/lib/storage";
import { requireCsrf, setCsrfCookie } from "@/lib/csrf";
import { PhotoStatus } from "@prisma/client";
import { withRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  return withRateLimit("confirm", async (innerRequest: NextRequest) => {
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
      const { photoId } = body;

      if (!photoId) {
        return NextResponse.json({ error: "Missing required field: photoId" }, { status: 400 });
      }

      // Find the photo asset
      const photoAsset = await prisma.photoAsset.findFirst({
        where: {
          id: photoId,
          organizationId: orgId,
        },
        include: {
          checkItem: { include: { job: true } },
        },
      });

      if (!photoAsset) {
        return NextResponse.json({ error: "Photo not found" }, { status: 404 });
      }

      // Verify the photo belongs to the user's organization
      if (photoAsset.organizationId !== orgId) {
        return NextResponse.json({ error: "Photo not found" }, { status: 404 });
      }

      // Verify the photo is in PENDING state (not already confirmed or failed)
      if (photoAsset.status !== PhotoStatus.PENDING) {
        return NextResponse.json({ error: "Photo cannot be confirmed in current state" }, { status: 409 });
      }

      // Verify job is still editable
      const editableStatuses = ["ASSIGNED", "IN_PROGRESS", "REWORK"];
      if (!editableStatuses.includes(photoAsset.checkItem?.job.status || "")) {
        return NextResponse.json({ error: "Job is locked and cannot be edited" }, { status: 422 });
      }

      // Verify installer is assigned to this job
      const userRole = session.user.role;
      if (userRole === "INSTALLER" || userRole === "SUBCONTRACTOR_MANAGER") {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true },
        });
        if (!user?.name || photoAsset.checkItem?.job.installerName !== user.name) {
          return NextResponse.json({ error: "You are not assigned to this job" }, { status: 403 });
        }
      }

      // The temp object key is stored in photoAsset.objectKey
      const tempObjectKey = photoAsset.objectKey;
      if (!tempObjectKey || !tempObjectKey.includes("/temp/")) {
        return NextResponse.json({ error: "Invalid photo state" }, { status: 400 });
      }

      // Verify the object exists in R2 and get its metadata (includes magic bytes validation)
      const metadata = await verifyUploadedObject(tempObjectKey);
      if (!metadata) {
        // Mark as failed
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return NextResponse.json({ error: "Uploaded object not found in storage or invalid image format" }, { status: 404 });
      }

      // Validate object size is within allowed limit
      const sizeValidation = await validateObjectSize(tempObjectKey);
      if (!sizeValidation.valid) {
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return NextResponse.json({ error: sizeValidation.error }, { status: 400 });
      }

      // Use the validated metadata size (already confirmed within limit)
      const validatedMetadata = sizeValidation.metadata!;

      // Validate size matches (within reasonable tolerance)
      if (validatedMetadata.sizeBytes === 0) {
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return NextResponse.json({ error: "Uploaded file is empty" }, { status: 400 });
      }

      // Validate content type matches expected image types
      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic"];
      if (!allowedTypes.includes(validatedMetadata.contentType!)) {
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return NextResponse.json({ error: "Invalid file type after upload" }, { status: 400 });
      }

      // Generate final immutable object key (deterministic: the reconciler
      // recomputes the same key to detect promotions whose DB update failed).
      // Use photoId as part of final key to ensure uniqueness and prevent replay
      const checkId = photoAsset.checkItemId!;
      const jobId = photoAsset.jobId!;
      const filename = photoAsset.filename;
      const finalObjectKey = buildFinalObjectKey(orgId, jobId, checkId, photoId, filename);

      // Promote temp object to final immutable key (copy, not move)
      // This prevents replay attacks - the presigned URL only works for the temp key
      const promoted = await promoteToFinalKey(tempObjectKey, finalObjectKey);
      if (!promoted) {
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return NextResponse.json({ error: "Failed to finalize upload" }, { status: 500 });
      }

      // Delete temp object after successful promotion. The result is tracked:
      // on failure the key is retained in tempObjectKey so the scheduled
      // reconciler removes the leftover (the confirmed final is never touched).
      const tempRemoved = await deleteTempObject(tempObjectKey);

      // Update photo asset with confirmed metadata and final object key.
      // The photoAsset update is guarded on status PENDING so a concurrent
      // abandoned-upload cleanup that claimed this record first wins the race:
      // updateMany then matches zero rows and we return 409 instead of
      // resurrecting a deleted record.
      const updatedPhoto = await prisma.$transaction(async (tx) => {
        // Update photo asset with final key and confirmed metadata
        const claim = await tx.photoAsset.updateMany({
          where: { id: photoId, status: PhotoStatus.PENDING },
          data: {
            status: PhotoStatus.CONFIRMED,
            uploadedAt: new Date(),
            confirmedAt: new Date(),
            sizeBytes: validatedMetadata.sizeBytes,
            contentType: validatedMetadata.contentType,
            objectKey: finalObjectKey, // Store final immutable key
            tempObjectKey: tempRemoved ? null : tempObjectKey, // retain for reconciler when removal failed
          },
        });

        if (claim.count !== 1) {
          throw new Error("PHOTO_CONFIRM_CONFLICT");
        }

        const updated = await tx.photoAsset.findUniqueOrThrow({
          where: { id: photoId },
        });

        // Link photo to check item
        await tx.checkItem.update({
          where: { id: photoAsset.checkItemId! },
          data: {
            photoId: photoId,
            done: true,
          },
        });

        // Update job status if first edit
        if (photoAsset.checkItem?.job.status === "ASSIGNED") {
          await tx.job.update({
            where: { id: photoAsset.jobId! },
            data: { status: "IN_PROGRESS" },
          });
        }

        // Audit log
        await tx.auditLog.create({
          data: {
            organizationId: orgId,
            userId: userId,
            action: "CONFIRM_PHOTO",
            entity: "PhotoAsset",
            entityId: photoId,
            metadata: {
              checkItemId: photoAsset.checkItemId,
              tempObjectKey,
              finalObjectKey,
              sizeBytes: validatedMetadata.sizeBytes,
              contentType: validatedMetadata.contentType,
            },
          },
        });

        return updated;
      });

      return NextResponse.json({
        success: true,
        photoId: updatedPhoto.id,
        checkId: photoAsset.checkItemId,
      });
    } catch (error) {
      // Lost a race with abandoned-upload cleanup (record claimed first).
      // The temp object is gone; the client must authorize a fresh upload.
      if (error instanceof Error && error.message === "PHOTO_CONFIRM_CONFLICT") {
        return NextResponse.json({ error: "Photo upload expired, please retry" }, { status: 409 });
      }
      console.error("[ConfirmUpload] Error:", error);
      return NextResponse.json({ error: "Failed to confirm upload" }, { status: 500 });
    }
  }, { limit: 20, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET() {
  // Bootstrap the CSRF double-submit cookie for subsequent mutations.
  const response = new NextResponse(null, { status: 200 });
  setCsrfCookie(response);
  return response;
}