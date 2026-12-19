import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getServerSession, hasInstallerOrAboveRole } from "@/lib/server-auth";
import { deleteObject, isR2Configured } from "@/lib/storage";
import { requireCsrf } from "@/lib/csrf";
import { EDITABLE_STATUSES } from "@/lib/domain";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

const photoIdSchema = z
  .string()
  .trim()
  .min(1, "Invalid photo ID")
  .max(64, "Invalid photo ID")
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid photo ID");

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
      return problemResponse({ status: 503, detail: "Photo storage not configured" });
    }

    const { id: rawPhotoId } = await params;
    const parsedId = photoIdSchema.safeParse(rawPhotoId);
    if (!parsedId.success) {
      return problemResponse({ status: 400, detail: "Invalid photo ID" });
    }
    const photoId = parsedId.data;

    // Authentication & authorization
    const session = await getServerSession();
    if (!session) {
      return problemResponse({ status: 401, detail: "Unauthorized" });
    }

    if (!hasInstallerOrAboveRole(session.user.role)) {
      return problemResponse({ status: 403, detail: "Forbidden" });
    }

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
      return problemResponse({ status: 404, detail: "Photo not found" });
    }

    // Authorization: check if user can delete this photo
    const canManageAll = ["OPS", "ORG_ADMIN", "SUPER_ADMIN"].includes(userRole);
    const job = photoAsset.checkItem?.job;

    // Can only delete if linked job is still editable (authoritative rule for all roles;
    // submitted/verified/closed evidence cannot be altered without a rework request).
    if (job && !(EDITABLE_STATUSES as readonly string[]).includes(job.status)) {
      return problemResponse({ status: 422, detail: "Job is locked and cannot be edited" });
    }

    if (!canManageAll) {
      // Installers can only delete their own uploads on assigned jobs
      if (photoAsset.uploadedById !== userId) {
        return problemResponse({ status: 403, detail: "You can only delete your own photos" });
      }

      if (!job || !job.installerId || job.installerId !== userId) {
        return problemResponse({ status: 403, detail: "You are not assigned to this job" });
      }
    }

    // Delete from R2 storage first. S3 deletes are idempotent on missing
    // keys, so a failure here means removal could not be confirmed — keep
    // the database record and report 502 so the client retries, instead of
    // orphaning a final object with no database record.
    const deleted = await deleteObject(photoAsset.objectKey);
    if (!deleted) {
      logger.error("photos.r2_delete_failed", { photoId });
      return problemResponse({ status: 502, detail: "Failed to delete photo, please retry" });
    }

    // Update check item to remove photo reference and unlock replacement upload
    await prisma.$transaction([
      ...(photoAsset.checkItemId
        ? [
            prisma.checkItem.update({
              where: { id: photoAsset.checkItemId },
              data: {
                photoId: null,
                done: false,
                photoData: null,
              },
            }),
          ]
        : []),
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
    logger.error("photos.delete_failed", { error });
    return problemResponse({ status: 500, detail: "Failed to delete photo" });
  }
  },
  { limit: 20, failClosed: true }
);