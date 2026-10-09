import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, requireServerInstallerOrAbove, getServerOrgId, getServerUserId } from "@/lib/server-auth";
import { verifyUploadedObject, promoteToFinalKey, deleteTempObject, isR2Configured } from "@/lib/storage";
import { PhotoStatus } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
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
    const body = await request.json();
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

    // Validate size matches (within reasonable tolerance)
    if (metadata.sizeBytes === 0) {
      await prisma.photoAsset.update({
        where: { id: photoId },
        data: { status: PhotoStatus.FAILED },
      });
      return NextResponse.json({ error: "Uploaded file is empty" }, { status: 400 });
    }

    // Validate content type matches expected image types
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic"];
    if (!allowedTypes.includes(metadata.contentType)) {
      await prisma.photoAsset.update({
        where: { id: photoId },
        data: { status: PhotoStatus.FAILED },
      });
      return NextResponse.json({ error: "Invalid file type after upload" }, { status: 400 });
    }

    // Generate final immutable object key
    // Use photoId as part of final key to ensure uniqueness and prevent replay
    const checkId = photoAsset.checkItemId!;
    const jobId = photoAsset.jobId!;
    const filename = photoAsset.filename;
    const finalObjectKey = `${orgId}/${jobId}/${checkId}/${photoId}.${filename.split(".").pop()?.toLowerCase() || "jpg"}`;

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

    // Delete temp object after successful promotion
    await deleteTempObject(tempObjectKey);

    // Update photo asset with confirmed metadata and final object key
    const updatedPhoto = await prisma.$transaction(async (tx) => {
      // Update photo asset with final key and confirmed metadata
      const updated = await tx.photoAsset.update({
        where: { id: photoId },
        data: {
          status: PhotoStatus.CONFIRMED,
          uploadedAt: new Date(),
          confirmedAt: new Date(),
          sizeBytes: metadata.sizeBytes,
          contentType: metadata.contentType,
          objectKey: finalObjectKey, // Store final immutable key
        },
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
            sizeBytes: metadata.sizeBytes,
            contentType: metadata.contentType,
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
    console.error("[ConfirmUpload] Error:", error);
    return NextResponse.json({ error: "Failed to confirm upload" }, { status: 500 });
  }
}