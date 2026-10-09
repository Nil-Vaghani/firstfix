import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, requireServerInstallerOrAbove, getServerOrgId, getServerUserId } from "@/lib/server-auth";
import { deleteObject, isR2Configured } from "@/lib/storage";
import { PhotoStatus } from "@prisma/client";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Check R2 configuration
    if (!isR2Configured()) {
      return NextResponse.json({ error: "Photo storage not configured" }, { status: 503 });
    }

    const { id: photoId } = await params;

    // Authentication & authorization
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await requireServerInstallerOrAbove();

    const orgId = session.user.organizationId;
    const userId = session.user.id;
    const userRole = session.user.role;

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

    // Authorization: check if user can delete this photo
    const canManageAll = ["OPS", "ORG_ADMIN", "SUPER_ADMIN"].includes(userRole);

    if (!canManageAll) {
      // Installers can only delete their own uploads on assigned jobs
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });

      if (photoAsset.uploadedById !== userId) {
        return NextResponse.json({ error: "You can only delete your own photos" }, { status: 403 });
      }

      const job = photoAsset.checkItem?.job;
      if (!job || !user?.name || job.installerName !== user.name) {
        return NextResponse.json({ error: "You are not assigned to this job" }, { status: 403 });
      }

      // Can only delete if job is still editable
      const editableStatuses = ["ASSIGNED", "IN_PROGRESS", "REWORK"];
      if (!editableStatuses.includes(job.status)) {
        return NextResponse.json({ error: "Job is locked and cannot be edited" }, { status: 422 });
      }
    }

    // Check if photo is confirmed (can't delete confirmed photos without admin)
    if (photoAsset.status === "CONFIRMED" && !["ORG_ADMIN", "SUPER_ADMIN"].includes(userRole)) {
      return NextResponse.json({ error: "Confirmed photos cannot be deleted" }, { status: 409 });
    }

    // Delete from R2 storage
    const deleted = await deleteObject(photoAsset.objectKey);
    if (!deleted) {
      console.error("[DeletePhoto] Failed to delete object from R2:", photoAsset.objectKey);
      // Continue with DB cleanup even if R2 deletion failed
    }

    // Update check item to remove photo reference
    await prisma.$transaction([
      prisma.checkItem.update({
        where: { id: photoAsset.checkItemId! },
        data: {
          photoId: null,
          done: false,
          photoData: null,
        },
      }),
      prisma.photoAsset.delete({
        where: { id: photoId },
      }),
      prisma.auditLog.create({
        data: {
          organizationId: orgId,
          userId: userId,
          action: "DELETE_PHOTO",
          entity: "PhotoAsset",
          entityId: photoId,
          metadata: {
            checkItemId: photoAsset.checkItemId,
            objectKey: photoAsset.objectKey,
            previousStatus: photoAsset.status,
          },
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DeletePhoto] Error:", error);
    return NextResponse.json({ error: "Failed to delete photo" }, { status: 500 });
  }
}