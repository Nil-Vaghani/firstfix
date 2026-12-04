import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession, hasInstallerOrAboveRole } from "@/lib/server-auth";
import { verifyUploadedObject, promoteToFinalKey, deleteTempObject, isR2Configured, validateObjectSize, buildFinalObjectKey, StorageUnavailableError } from "@/lib/storage";
import { EDITABLE_STATUSES } from "@/lib/domain";
import { requireCsrf, setCsrfCookie } from "@/lib/csrf";
import { PhotoStatus } from "@prisma/client";
import { withRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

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
      const { photoId } = body as Record<string, unknown>;

      if (typeof photoId !== "string" || !photoId) {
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
        return NextResponse.json(
          { error: "Photo cannot be confirmed in its current state. Re-authorize the upload to retry." },
          { status: 409 },
        );
      }

      // Verify job is still editable (authoritative rule — agrees with server actions)
      if (!(EDITABLE_STATUSES as readonly string[]).includes(photoAsset.checkItem?.job.status || "")) {
        return NextResponse.json({ error: "Job is locked and cannot be edited" }, { status: 422 });
      }

      // Verify installer is assigned to this job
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
        if (!userName || photoAsset.checkItem?.job.installerName !== userName) {
          return NextResponse.json({ error: "You are not assigned to this job" }, { status: 403 });
        }
      }

      // The temp object key is stored in photoAsset.objectKey
      const tempObjectKey = photoAsset.objectKey;
      if (!tempObjectKey || !tempObjectKey.includes("/temp/")) {
        return NextResponse.json({ error: "Invalid photo state" }, { status: 400 });
      }

      // Verify the object exists in R2 and get its metadata (includes magic bytes validation).
      // Missing objects are retryable (never FAILED): the upload may not have
      // landed yet. Storage outages answer 503 (never FAILED).
      let metadata;
      try {
        metadata = await verifyUploadedObject(tempObjectKey);
      } catch (error) {
        if (error instanceof StorageUnavailableError) {
          return NextResponse.json({ error: "Photo storage temporarily unavailable, please retry" }, { status: 503 });
        }
        throw error;
      }
      if (!metadata) {
        return NextResponse.json({ error: "Uploaded object not found in storage or invalid image format" }, { status: 404 });
      }

      // Validate object size is within allowed limit. Only a successfully-read
      // violating object is a definitive content failure (FAILED); a missing
      // object or an outage stays retryable with the asset left PENDING.
      let sizeValidation;
      try {
        sizeValidation = await validateObjectSize(tempObjectKey);
      } catch (error) {
        if (error instanceof StorageUnavailableError) {
          return NextResponse.json({ error: "Photo storage temporarily unavailable, please retry" }, { status: 503 });
        }
        throw error;
      }
      if (sizeValidation.notFound) {
        return NextResponse.json({ error: sizeValidation.error }, { status: 404 });
      }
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
        return NextResponse.json({ error: "Invalid file type after upload" }, { status: 400 });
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
          return NextResponse.json({ error: "Photo storage temporarily unavailable, please retry" }, { status: 503 });
        }
        throw error;
      }
      if (!promoted) {
        return NextResponse.json({ error: "Uploaded object no longer available, please retry the upload" }, { status: 404 });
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
        return NextResponse.json({ error: "Photo upload expired, please retry" }, { status: 409 });
      }
      logger.error("photos.confirm_failed", { error });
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