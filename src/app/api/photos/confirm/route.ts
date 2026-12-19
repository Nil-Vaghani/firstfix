import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, hasInstallerOrAboveRole } from "@/lib/server-auth";
import { verifyUploadedObject, promoteToFinalKey, deleteTempObject, isR2Configured, validateObjectSize, buildFinalObjectKey, StorageUnavailableError } from "@/lib/storage";
import { EDITABLE_STATUSES } from "@/lib/domain";
import { requireCsrf, setCsrfCookie } from "@/lib/csrf";
import { PhotoStatus } from "@prisma/client";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest) {
  return withRateLimit("confirm", async (innerRequest: NextRequest) => {
    try {
      // CSRF: session-authenticated mutation — missing/invalid token is rejected.
      const csrfError = requireCsrf(innerRequest);
      if (csrfError) return csrfError;
      // Check R2 configuration
      if (!isR2Configured()) {
        return problemResponse({ status: 503, detail: "Photo storage not configured", instance: "/api/photos/confirm" });
      }

      // Authentication & authorization
      const session = await getServerSession();
      if (!session) {
        return problemResponse({ status: 401, detail: "Unauthorized", instance: "/api/photos/confirm" });
      }

      if (!hasInstallerOrAboveRole(session.user.role)) {
        return problemResponse({ status: 403, detail: "Forbidden", instance: "/api/photos/confirm" });
      }

      const orgId = session.user.organizationId;
      const userId = session.user.id;

      // Parse request body
      let body: unknown;
      try {
        body = await innerRequest.json();
      } catch {
        return problemResponse({ status: 400, detail: "Invalid JSON payload", instance: "/api/photos/confirm" });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return problemResponse({ status: 400, detail: "Invalid request payload", instance: "/api/photos/confirm" });
      }
      const { photoId } = body as Record<string, unknown>;

      if (typeof photoId !== "string" || !photoId) {
        return problemResponse({ status: 400, detail: "Missing required field: photoId", instance: "/api/photos/confirm" });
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
        return problemResponse({ status: 404, detail: "Photo not found", instance: "/api/photos/confirm" });
      }

      // Verify the photo belongs to the user's organization
      if (photoAsset.organizationId !== orgId) {
        return problemResponse({ status: 404, detail: "Photo not found", instance: "/api/photos/confirm" });
      }

      // Verify the photo is in PENDING state (not already confirmed or failed).
      // Re-confirming a CONFIRMED asset is an idempotent success (same ids,
      // no duplicate side effects) so client retries are safe.
      if (photoAsset.status === PhotoStatus.CONFIRMED) {
        return NextResponse.json({
          success: true,
          photoId: photoAsset.id,
          checkId: photoAsset.checkItemId,
        });
      }
      if (photoAsset.status !== PhotoStatus.PENDING) {
        return problemResponse({
          status: 409,
          detail: "Photo cannot be confirmed in its current state. Re-authorize the upload to retry.",
          instance: "/api/photos/confirm",
        });
      }

      // Verify job is still editable (authoritative rule — agrees with server actions)
      if (!(EDITABLE_STATUSES as readonly string[]).includes(photoAsset.checkItem?.job.status || "")) {
        return problemResponse({ status: 422, detail: "Job is locked and cannot be edited", instance: "/api/photos/confirm" });
      }

      // Verify installer is assigned to this job (immutable installerId check)
      const userRole = session.user.role;
      if (userRole === "INSTALLER" || userRole === "SUBCONTRACTOR_MANAGER") {
        if (!photoAsset.checkItem?.job.installerId || photoAsset.checkItem.job.installerId !== userId) {
          return problemResponse({ status: 403, detail: "You are not assigned to this job", instance: "/api/photos/confirm" });
        }
      }

      // The temp object key is stored in photoAsset.objectKey
      const tempObjectKey = photoAsset.objectKey;
      if (!tempObjectKey || !tempObjectKey.includes("/temp/")) {
        return problemResponse({ status: 400, detail: "Invalid photo state", instance: "/api/photos/confirm" });
      }

      // Verify the object exists in R2 and get its metadata (includes magic bytes validation).
      // Missing objects are retryable (never FAILED): the upload may not have
      // landed yet. Storage outages answer 503 (never FAILED).
      let metadata;
      try {
        metadata = await verifyUploadedObject(tempObjectKey);
      } catch (error) {
        if (error instanceof StorageUnavailableError) {
          return problemResponse({ status: 503, detail: "Photo storage temporarily unavailable, please retry", instance: "/api/photos/confirm" });
        }
        throw error;
      }
      if (!metadata) {
        return problemResponse({ status: 404, detail: "Uploaded object not found in storage or invalid image format", instance: "/api/photos/confirm" });
      }

      // Validate object size is within allowed limit. Only a successfully-read
      // violating object is a definitive content failure (FAILED); a missing
      // object or an outage stays retryable with the asset left PENDING.
      let sizeValidation;
      try {
        sizeValidation = await validateObjectSize(tempObjectKey);
      } catch (error) {
        if (error instanceof StorageUnavailableError) {
          return problemResponse({ status: 503, detail: "Photo storage temporarily unavailable, please retry", instance: "/api/photos/confirm" });
        }
        throw error;
      }
      if (sizeValidation.notFound) {
        return problemResponse({ status: 404, detail: sizeValidation.error ?? "Uploaded object not found", instance: "/api/photos/confirm" });
      }
      if (!sizeValidation.valid) {
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return problemResponse({ status: 400, detail: sizeValidation.error ?? "Invalid file size", instance: "/api/photos/confirm" });
      }

      // Use the validated metadata size (already confirmed within limit)
      const validatedMetadata = sizeValidation.metadata!;

      // Validate size matches (within reasonable tolerance)
      if (validatedMetadata.sizeBytes === 0) {
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return problemResponse({ status: 400, detail: "Uploaded file is empty", instance: "/api/photos/confirm" });
      }

      // Validate content type matches expected image types (preferring magic-byte inspection)
      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic"];
      const verifiedContentType = metadata.contentType || validatedMetadata.contentType;
      if (
        !verifiedContentType ||
        !allowedTypes.includes(verifiedContentType) ||
        (validatedMetadata.contentType && !allowedTypes.includes(validatedMetadata.contentType))
      ) {
        await prisma.photoAsset.update({
          where: { id: photoId },
          data: { status: PhotoStatus.FAILED },
        });
        return problemResponse({ status: 400, detail: "Invalid file type after upload", instance: "/api/photos/confirm" });
      }

      // Generate final immutable object key (deterministic: the reconciler
      // recomputes the same key to detect promotions whose DB update failed).
      // Use photoId as part of final key to ensure uniqueness and prevent replay
      const checkId = photoAsset.checkItemId!;
      const jobId = photoAsset.jobId!;
      const filename = photoAsset.filename;
      const finalObjectKey = buildFinalObjectKey(orgId, jobId, checkId, photoId, filename, verifiedContentType);

      // Promote temp object to final immutable key (copy, not move)
      // This prevents replay attacks - the presigned URL only works for the temp key.
      // An outage throws StorageUnavailableError (503, asset stays PENDING for
      // retry); a false return means the temp object vanished mid-confirm, so
      // the asset also stays PENDING for a retry instead of FAILED.
      let promoted;
      try {
        promoted = await promoteToFinalKey(tempObjectKey, finalObjectKey);
      } catch (error) {
        if (error instanceof StorageUnavailableError) {
          return problemResponse({ status: 503, detail: "Photo storage temporarily unavailable, please retry", instance: "/api/photos/confirm" });
        }
        throw error;
      }
      if (!promoted) {
        return problemResponse({ status: 404, detail: "Uploaded object no longer available, please retry the upload", instance: "/api/photos/confirm" });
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
            contentType: verifiedContentType,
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

        // Audit log (minimized: ids + validated content descriptors only —
        // storage object keys are never written to audit rows).
        await tx.auditLog.create({
          data: {
            organizationId: orgId,
            userId: userId,
            action: "CONFIRM_PHOTO",
            entity: "PhotoAsset",
            entityId: photoId,
            metadata: {
              checkItemId: photoAsset.checkItemId,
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
        return problemResponse({ status: 409, detail: "Photo upload expired, please retry", instance: "/api/photos/confirm" });
      }
      logger.error("photos.confirm_failed", { error });
      return problemResponse({ status: 500, detail: "Failed to confirm upload", instance: "/api/photos/confirm" });
    }
  }, { limit: 20, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET() {
  // Bootstrap the CSRF double-submit cookie for subsequent mutations.
  const response = new NextResponse(null, { status: 200 });
  setCsrfCookie(response);
  return response;
}