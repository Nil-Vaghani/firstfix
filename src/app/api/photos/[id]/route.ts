import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, requireServerInstallerOrAbove, getServerOrgId, getServerUserId } from "@/lib/server-auth";
import { deleteObject, isR2Configured } from "@/lib/storage";
import { requireCsrf } from "@/lib/csrf";
import { EDITABLE_STATUSES } from "@/lib/domain";
import { withRateLimit } from "@/lib/rate-limit";
import { PhotoStatus } from "@prisma/client";

export const DELETE = withRateLimit(
  "photo-delete",
  async (
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
  ) => {
  try {
    // CSRF: session-authenticated mutation — missing/invalid token is rejected.
    const csrfError = requireCsrf(request);
    if (csrfError) return csrfError;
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

      // Can only delete if job is still editable (authoritative rule)
      if (!(EDITABLE_STATUSES as readonly string[]).includes(job.status)) {
        return NextResponse.json({ error: "Job is locked and cannot be edited" }, { status: 422 });
      }
    }

    // Check if photo is confirmed (can't delete confirmed photos without admin)
    if (photoAsset.status === "CONFIRMED" && !["ORG_ADMIN", "SUPER_ADMIN"].includes(userRole)) {
      return NextResponse.json({ error: "Confirmed photos cannot be deleted" }, { status: 409 });
    }

    // Delete from R2 storage first. S3 deletes are idempotent on missing
    // keys, so a failure here means removal could not be confirmed — keep
    // the database record and report 502 so the client retries, instead of
    // orphaning a final object with no database record.
    const deleted = await deleteObject(photoAsset.objectKey);
    if (!deleted) {
      console.error("[DeletePhoto] Failed to delete object from R2, keeping record:", photoAsset.objectKey);
      return NextResponse.json({ error: "Failed to delete photo, please retry" }, { status: 502 });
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
          // Minimized: the deleted row's storage key is not recorded (the
          // final key is deterministic from entityId if ever needed).
          metadata: {
            checkItemId: photoAsset.checkItemId,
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
  },
  { limit: 20, failClosed: true }
);