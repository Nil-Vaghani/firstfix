import { S3Client, PutObjectCommand, HeadObjectCommand, DeleteObjectCommand, GetObjectCommand, CopyObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "./db";

// R2 configuration
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME;

if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
  console.warn("[Storage] R2 environment variables not fully configured. Photo upload will not work.");
}

const s3Client = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID || "",
    secretAccessKey: R2_SECRET_ACCESS_KEY || "",
  },
});

export interface UploadAuthResult {
  uploadUrl: string;
  objectKey: string;
  finalObjectKey: string;
  photoId: string;
  expiresAt: Date;
}

/**
 * Thrown when the storage backend cannot be reached or fails transiently
 * (network outage, 5xx, credentials/endpoint problems). Callers must treat
 * this as retryable: never mark an upload permanently FAILED because of it.
 * A missing object or definitively invalid content is NOT this error — those
 * stay ordinary null/false results.
 */
export class StorageUnavailableError extends Error {
  constructor(message = "Photo storage temporarily unavailable") {
    super(message);
    this.name = "StorageUnavailableError";
  }
}

/** True for storage "no such key" failures (object simply absent). */
export function isNotFoundStorageError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: unknown; Code?: unknown; $metadata?: { httpStatusCode?: unknown } };
  if (err.name === "NotFound" || err.name === "NoSuchKey" || err.name === "NotFoundException") return true;
  if (err.Code === "NoSuchKey" || err.Code === "NotFound") return true;
  return err.$metadata?.httpStatusCode === 404;
}

export interface PhotoMetadata {
  contentType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
}

/**
 * Generate a unique object key for the photo upload (quarantine/temp key)
 * Format: orgId/jobId/checkId/temp/{uuid}.{ext}
 * This is the key used for the presigned PUT URL (upload target)
 */
export function generateTempObjectKey(orgId: string, jobId: string, checkId: string, filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() || "jpg";
  const uuid = crypto.randomUUID();
  return `${orgId}/${jobId}/${checkId}/temp/${uuid}.${ext}`;
}

/**
 * Generate the final immutable object key for a confirmed photo
 * Format: orgId/jobId/checkId/{photoId}.{ext}
 * This is the final immutable key that the browser's upload URL CANNOT modify.
 */
export function generateFinalObjectKey(orgId: string, jobId: string, checkId: string, photoId: string, filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() || "jpg";
  return `${orgId}/${jobId}/${checkId}/${photoId}.${ext}`;
}

/**
 * Generate the final immutable object key for a confirmed photo
 * Format: orgId/jobId/checkId/{photoId}.{ext}
 * Deterministic from the PhotoAsset row: the reconciler recomputes it to
 * detect a promotion whose database update never landed.
 */
export function buildFinalObjectKey(orgId: string, jobId: string, checkId: string, photoId: string, filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() || "jpg";
  return `${orgId}/${jobId}/${checkId}/${photoId}.${ext}`;
}

/**
 * Validate file type and size
 */
export function validateFileUpload(file: File | { type: string; size: number }): { valid: boolean; error?: string } {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic"];
  const maxSize = 5 * 1024 * 1024; // 5MB

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: "Invalid file type. Allowed: JPEG, PNG, WebP, HEIC" };
  }

  if (file.size > maxSize) {
    return { valid: false, error: "File too large. Maximum size: 5MB" };
  }

  return { valid: true };
}

/**
 * Validate image file by checking magic bytes
 * Reads minimal bytes from the object to verify it's a valid image
 */
export async function validateImageMagicBytes(objectKey: string): Promise<{ valid: boolean; detectedType?: string; error?: string }> {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }

  try {
    // Get first 12 bytes to check magic bytes
    const command = new GetObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: objectKey,
      Range: "bytes=0-11", // First 12 bytes
    });

    const response = await s3Client.send(command);
    const chunks: Uint8Array[] = [];
    for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);

    if (bytes.length < 12) {
      return { valid: false, error: "File too small to validate" };
    }

    // Check magic bytes for supported image formats
    // JPEG: FF D8 FF
    if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
      return { valid: true, detectedType: "image/jpeg" };
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47 &&
        bytes[4] === 0x0D && bytes[5] === 0x0A && bytes[6] === 0x1A && bytes[7] === 0x0A) {
      return { valid: true, detectedType: "image/png" };
    }
    // WebP: RIFF....WEBP
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
        bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
      return { valid: true, detectedType: "image/webp" };
    }
    // HEIC: ftypheic or ftypmif1
    const ftyp = bytes.subarray(4, 12).toString();
    if (ftyp.includes("heic") || ftyp.includes("mif1")) {
      return { valid: true, detectedType: "image/heic" };
    }

    return { valid: false, error: "Invalid or unsupported image format" };
  } catch (error) {
    // A missing object is definitive (nothing to validate); an outage must
    // propagate as retryable instead of looking like invalid content.
    if (isNotFoundStorageError(error)) {
      return { valid: false, error: "Upload not found" };
    }
    throw new StorageUnavailableError();
  }
}

/**
 * Create a presigned PUT URL for direct upload to R2 (quarantine key)
 */
export async function createPresignedUploadUrl(
  objectKey: string,
  contentType: string,
  expiresInSeconds = 300 // 5 minutes
): Promise<string> {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }

  const command = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: objectKey,
    ContentType: contentType,
  });

  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}

/**
 * Verify the uploaded object exists and get its metadata
 * Also validates magic bytes
 *
 * Returns null ONLY for definitive outcomes: the object is absent or its
 * content is not a supported image. Storage outages throw
 * StorageUnavailableError so callers can answer 503/retry without marking
 * the asset FAILED.
 */
export async function verifyUploadedObject(objectKey: string): Promise<PhotoMetadata | null> {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }

  try {
    // First validate magic bytes
    const magicValidation = await validateImageMagicBytes(objectKey);
    if (!magicValidation.valid) {
      return null;
    }

    const command = new HeadObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: objectKey,
    });

    const response = await s3Client.send(command);

    return {
      contentType: response.ContentType || "application/octet-stream",
      sizeBytes: response.ContentLength || 0,
    };
  } catch (error) {
    if (error instanceof StorageUnavailableError) throw error;
    if (isNotFoundStorageError(error)) return null;
    throw new StorageUnavailableError();
  }
}

/**
 * Copy uploaded object from temp/quarantine key to final immutable key
 * This prevents replay attacks since the presigned URL only works for the temp key
 *
 * Returns true on success. Storage outages throw StorageUnavailableError so
 * callers answer 503/retry instead of recording a permanent failure.
 */
export async function promoteToFinalKey(tempObjectKey: string, finalObjectKey: string): Promise<boolean> {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }

  try {
    const command = new CopyObjectCommand({
      Bucket: R2_BUCKET_NAME,
      CopySource: `${R2_BUCKET_NAME}/${tempObjectKey}`,
      Key: finalObjectKey,
    });

    await s3Client.send(command);
    return true;
  } catch (error) {
    console.error("[Storage] Failed to promote object to final key:", error);
    if (isNotFoundStorageError(error)) return false;
    throw new StorageUnavailableError();
  }
}

/**
 * Generate a presigned GET URL for viewing a photo (uses FINAL object key)
 */
export async function createPresignedViewUrl(
  objectKey: string,
  expiresInSeconds = 600 // 10 minutes
): Promise<string> {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }

  const command = new GetObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: objectKey,
  });

  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}

/**
 * Delete an object from R2
 */
export async function deleteObject(objectKey: string): Promise<boolean> {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }

  try {
    const command = new DeleteObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: objectKey,
    });

    await s3Client.send(command);
    return true;
  } catch (error) {
    console.error("[Storage] Failed to delete object:", error);
    return false;
  }
}

/**
 * Delete temp object after promotion (cleanup)
 */
export async function deleteTempObject(objectKey: string): Promise<boolean> {
  return deleteObject(objectKey);
}

export interface R2ObjectStat {
  sizeBytes: number;
  contentType: string;
}

function isNotFoundError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const err = error as { name?: unknown; $metadata?: unknown };
  if (err.name === "NotFound" || err.name === "NoSuchKey" || err.name === "NoSuchBucket") return true;
  if (typeof err.$metadata === "object" && err.$metadata !== null) {
    const status = (err.$metadata as { httpStatusCode?: unknown }).httpStatusCode;
    if (status === 404) return true;
  }
  return false;
}

/**
 * HEAD an object: returns metadata when present, null when verifiably
 * absent, and throws on transport/auth errors so callers can retry later
 * instead of mistaking an outage for absence.
 */
export async function statObject(objectKey: string): Promise<R2ObjectStat | null> {
  if (!R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }
  try {
    const response = await s3Client.send(
      new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: objectKey })
    );
    return {
      sizeBytes: response.ContentLength || 0,
      contentType: response.ContentType || "application/octet-stream",
    };
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

/**
 * Injectable R2 operations for cleanup/reconciliation. Production uses the
 * real client; tests inject fakes. Object keys are safe to log (they are
 * not secrets); presigned URLs and credentials must never be logged.
 */
export interface R2Ops {
  statObject(key: string): Promise<R2ObjectStat | null>;
  removeObject(key: string): Promise<boolean>;
}

const defaultR2Ops: R2Ops = {
  statObject,
  removeObject: deleteObject,
};

/**
 * Check if R2 is properly configured
 */
export function isR2Configured(): boolean {
  return !!(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET_NAME);
}


/**
 * Maximum PENDING records processed per cleanup run. Cleanup is invoked on a
 * schedule, so bounding each run keeps invocations short and idempotent;
 * leftovers are picked up on the next run.
 */
const CLEANUP_BATCH_LIMIT = 500;

export interface CleanupResult {
  cleanedCount: number;
  /** Expired PENDING rows recovered to CONFIRMED because the final object existed. */
  recoveredCount: number;
  failedCount: number;
  /** Anomalies logged for investigation instead of deleted. */
  reportedCount: number;
}

/**
 * Recover an expired PENDING row whose final object already exists in R2
 * (promotion succeeded but the database update never landed, or cleanup is
 * racing a confirmation that already copied). Replays the confirmation
 * effects — guarded on status PENDING so exactly one of recovery /
 * confirmation / cleanup wins — links the check item, and removes the temp
 * object best-effort (the reconciler retries leftovers via tempObjectKey).
 *
 * Returns "recovered" | "conflicted" (someone else claimed it) | "skipped".
 */
async function recoverConfirmedRow(
  asset: { id: string; organizationId: string; jobId: string | null; checkItemId: string | null; objectKey: string; filename: string },
  finalObjectKey: string,
  stat: R2ObjectStat,
  ops: R2Ops
): Promise<"recovered" | "conflicted" | "skipped"> {
  if (!asset.checkItemId || !asset.jobId) {
    // Cannot safely re-link without job/check references: report, don't touch.
    console.warn("[Cleanup] Expired PENDING record without job/check refs, reporting:", asset.id);
    return "skipped";
  }
  try {
    await prisma.$transaction(async (tx) => {
      const claim = await tx.photoAsset.updateMany({
        where: { id: asset.id, status: "PENDING" },
        data: {
          status: "CONFIRMED",
          objectKey: finalObjectKey,
          tempObjectKey: asset.objectKey,
          sizeBytes: stat.sizeBytes,
          contentType: stat.contentType,
          uploadedAt: new Date(),
          confirmedAt: new Date(),
        },
      });
      if (claim.count !== 1) throw new Error("RECOVERY_CONFLICT");

      await tx.checkItem.update({
        where: { id: asset.checkItemId as string },
        data: { photoId: asset.id, done: true },
      });

      const job = await tx.job.findUnique({
        where: { id: asset.jobId as string },
        select: { status: true },
      });
      if (job?.status === "ASSIGNED") {
        await tx.job.update({
          where: { id: asset.jobId as string },
          data: { status: "IN_PROGRESS" },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: asset.organizationId,
          action: "RECOVER_PHOTO",
          entity: "PhotoAsset",
          entityId: asset.id,
          // Minimized: no storage object keys in audit rows.
          metadata: { checkItemId: asset.checkItemId, sizeBytes: stat.sizeBytes },
        },
      });
    });

    // Best-effort temp removal; tempObjectKey is retained for the reconciler.
    try {
      const removed = await ops.removeObject(asset.objectKey);
      if (removed) {
        await prisma.photoAsset.updateMany({
          where: { id: asset.id, status: "CONFIRMED" },
          data: { tempObjectKey: null },
        });
      }
    } catch (error) {
      console.error("[Cleanup] Temp removal after recovery failed, will retry:", asset.id);
    }
    return "recovered";
  } catch (error) {
    if (error instanceof Error && error.message === "RECOVERY_CONFLICT") return "conflicted";
    throw error;
  }
}

/**
 * Safe cleanup process for expired PENDING uploads and abandoned quarantine objects.
 *
 * This function:
 * - Selects only PhotoAsset records with status PENDING older than `maxAgeMs`
 *   (CONFIRMED/UPLOADED/FAILED records — i.e. final objects — are never selected)
 * - RECOVERY FIRST: recomputes the deterministic final key; when the final
 *   object already exists in R2 (promotion succeeded but the DB update never
 *   landed), the row is recovered to CONFIRMED instead of deleted — a
 *   cleanup/confirmation race becomes a recovery, never data loss
 * - Deletes the corresponding temporary objects from R2 (only `/temp/` keys),
 *   verifying absence via HEAD: a verifiably-missing temp object deletes just
 *   the row; an un reachable R2 keeps the row for a later retry
 * - Removes rows via a conditional delete guarded on `status: PENDING`, so a
 *   concurrent confirmation that flips the record to CONFIRMED wins the race
 * - Is idempotent and safe to retry; processes at most CLEANUP_BATCH_LIMIT
 *   records per run (bounded); never deletes R2 objects whose key is not a
 *   `/temp/` quarantine key; reports (rather than deletes) rows it cannot
 *   safely classify
 *
 * A typical deployment runs this as a scheduled job (e.g. Vercel Cron).
 */
export async function cleanupAbandonedUploads(
  maxAgeMs?: number,
  ops: R2Ops = defaultR2Ops
): Promise<CleanupResult> {
  const configured = Number(process.env.PENDING_CLEANUP_MAX_AGE_MS);
  const ageLimit = maxAgeMs ?? (Number.isFinite(configured) && configured > 0 ? configured : 60 * 60 * 1000); // 1 hour default
  const cutoff = new Date(Date.now() - ageLimit);

  const result: CleanupResult = { cleanedCount: 0, recoveredCount: 0, failedCount: 0, reportedCount: 0 };

  try {
    // Only expired PENDING records. CONFIRMED final objects are never selected.
    // Active (recent) uploads are excluded by the age gate.
    const pendingAssets = await prisma.photoAsset.findMany({
      where: { status: "PENDING", createdAt: { lt: cutoff } },
      select: {
        id: true,
        organizationId: true,
        jobId: true,
        checkItemId: true,
        objectKey: true,
        filename: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
      take: CLEANUP_BATCH_LIMIT,
    });

    for (const asset of pendingAssets) {
      try {
        if (!asset.objectKey || !asset.objectKey.includes("/temp/")) {
          // No quarantine key: nothing in R2 to remove. Report the anomaly
          // and remove only the stale DB row (no R2 object is touched here).
          console.warn("[Cleanup] Expired PENDING record without /temp/ key:", asset.id);
          result.reportedCount++;
          const deleted = await prisma.photoAsset.deleteMany({
            where: { id: asset.id, status: "PENDING" },
          });
          if (deleted.count === 1) result.cleanedCount++;
          continue;
        }

        // Recovery check before any deletion: if promotion already copied the
        // final object, confirm the row instead of destroying evidence.
        if (asset.jobId && asset.checkItemId) {
          const finalObjectKey = buildFinalObjectKey(
            asset.organizationId,
            asset.jobId,
            asset.checkItemId,
            asset.id,
            asset.filename
          );
          let finalStat: R2ObjectStat | null = null;
          try {
            finalStat = await ops.statObject(finalObjectKey);
          } catch {
            // R2 unreachable: cannot classify — retry on a later run.
            console.error("[Cleanup] R2 stat failed, will retry:", asset.id);
            result.failedCount++;
            continue;
          }
          if (finalStat) {
            const outcome = await recoverConfirmedRow(
              {
                id: asset.id,
                organizationId: asset.organizationId,
                jobId: asset.jobId,
                checkItemId: asset.checkItemId,
                objectKey: asset.objectKey,
                filename: asset.filename,
              },
              finalObjectKey,
              finalStat,
              ops
            );
            if (outcome === "recovered") result.recoveredCount++;
            // "conflicted": confirmation won the race — leave it alone.
            // "skipped": refs missing — already reported inside.
            if (outcome === "skipped") result.reportedCount++;
            continue;
          }
        } else {
          console.warn("[Cleanup] Expired PENDING record without job/check refs:", asset.id);
          result.reportedCount++;
        }

        // No final object: verify the temp object's state before deleting.
        let tempStat: R2ObjectStat | null = null;
        try {
          tempStat = await ops.statObject(asset.objectKey);
        } catch {
          console.error("[Cleanup] R2 stat failed, will retry:", asset.id);
          result.failedCount++;
          continue;
        }

        if (tempStat) {
          // Temp exists: remove it first. On failure keep the DB record so a
          // later run retries instead of orphaning the object.
          let removed = false;
          try {
            removed = await ops.removeObject(asset.objectKey);
          } catch {
            removed = false;
          }
          if (!removed) {
            console.error("[Cleanup] Failed to delete temp object, will retry:", asset.id);
            result.failedCount++;
            continue;
          }
        }
        // tempStat === null: temp verifiably absent (never uploaded or already
        // removed) — deleting just the row is safe.

        // Conditional delete: matches only if still PENDING. A concurrent
        // confirmation flips the record to CONFIRMED first and wins the race;
        // then this matches zero rows and the confirmed record is preserved.
        const deleted = await prisma.photoAsset.deleteMany({
          where: { id: asset.id, status: "PENDING" },
        });
        if (deleted.count === 1) {
          result.cleanedCount++;
        }
        // count === 0: raced with confirmation (record now CONFIRMED) or
        // already cleaned — leave it alone, not a failure.
      } catch (error) {
        console.error("[Cleanup] Failed to cleanup abandoned upload:", asset.id, error);
        result.failedCount++;
      }
    }

    return result;
  } catch (error) {
    console.error("[Cleanup] Error during abandoned upload cleanup:", error);
    return { cleanedCount: 0, recoveredCount: 0, failedCount: 1, reportedCount: 0 };
  }
}

/**
 * Reconcile leftover temp objects for CONFIRMED records plus expired PENDING
 * rows (via cleanupAbandonedUploads, which includes final-object recovery).
 *
 * Covers the documented failure cases:
 * - confirm succeeded but temp deletion failed → tempObjectKey retained on
 *   the CONFIRMED row; the reconciler removes the leftover temp object and
 *   clears the field. The final object is never touched.
 * - cleanup raced confirmation → exactly one side claims the row via the
 *   PENDING guard; the loser skips. A promotion that landed first is
 *   recovered to CONFIRMED rather than deleted.
 * - pending row references a missing temp object → verified via HEAD, then
 *   only the row is removed (nothing to delete in R2).
 * - concurrent retries → all mutations are conditional (updateMany/
 *   deleteMany with status guards); reruns are no-ops.
 *
 * Rows the reconciler cannot safely classify are logged + counted in
 * `reportedCount` for investigation instead of deleted.
 */
export async function reconcilePhotoOrphans(
  maxAgeMs?: number,
  ops: R2Ops = defaultR2Ops
): Promise<CleanupResult> {
  const configured = Number(process.env.PENDING_CLEANUP_MAX_AGE_MS);
  const ageLimit = maxAgeMs ?? (Number.isFinite(configured) && configured > 0 ? configured : 60 * 60 * 1000);
  const cutoff = new Date(Date.now() - ageLimit);

  const result: CleanupResult = { cleanedCount: 0, recoveredCount: 0, failedCount: 0, reportedCount: 0 };

  try {
    // Leftover temps for confirmed records (confirm succeeded, temp removal failed).
    const confirmedLeftovers = await prisma.photoAsset.findMany({
      where: {
        status: "CONFIRMED",
        tempObjectKey: { not: null },
        updatedAt: { lt: cutoff },
      },
      select: { id: true, tempObjectKey: true },
      orderBy: { updatedAt: "asc" },
      take: CLEANUP_BATCH_LIMIT,
    });

    for (const row of confirmedLeftovers) {
      const tempKey = row.tempObjectKey;
      if (!tempKey || !tempKey.includes("/temp/")) {
        // Not a quarantine key: never touch R2 — just clear the stale field
        // when still CONFIRMED, and report the anomaly.
        console.warn("[Reconcile] CONFIRMED record with non-temp tempObjectKey:", row.id);
        result.reportedCount++;
        await prisma.photoAsset.updateMany({
          where: { id: row.id, status: "CONFIRMED" },
          data: { tempObjectKey: null },
        });
        continue;
      }
      try {
        let stat: R2ObjectStat | null = null;
        try {
          stat = await ops.statObject(tempKey);
        } catch {
          console.error("[Reconcile] R2 stat failed, will retry:", row.id);
          result.failedCount++;
          continue;
        }
        if (stat) {
          let removed = false;
          try {
            removed = await ops.removeObject(tempKey);
          } catch {
            removed = false;
          }
          if (!removed) {
            console.error("[Reconcile] Temp removal failed, will retry:", row.id);
            result.failedCount++;
            continue;
          }
        }
        // Temp gone (removed or verifiably absent): clear the field guardedly.
        const cleared = await prisma.photoAsset.updateMany({
          where: { id: row.id, status: "CONFIRMED", tempObjectKey: tempKey },
          data: { tempObjectKey: null },
        });
        if (cleared.count === 1) result.cleanedCount++;
      } catch (error) {
        console.error("[Reconcile] Failed to reconcile record:", row.id, error);
        result.failedCount++;
      }
    }

    // Expired PENDING rows, including final-object recovery.
    const pending = await cleanupAbandonedUploads(maxAgeMs, ops);
    result.cleanedCount += pending.cleanedCount;
    result.recoveredCount += pending.recoveredCount;
    result.failedCount += pending.failedCount;
    result.reportedCount += pending.reportedCount;

    return result;
  } catch (error) {
    console.error("[Reconcile] Error during orphan reconciliation:", error);
    result.failedCount++;
    return result;
  }
}

/**
 * Maximum allowed upload size for photos
 * Matches the validateFileUpload limit - 5MB
 * This ensures the size is enforced both before upload (client-side declaration)
 * and during confirmation (server-side verification of actual object size).
 */
export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Validate that the uploaded object's size is within the allowed limit.
 * Returns the metadata if valid, or a definitive failure otherwise.
 *
 * `notFound` marks "object absent" (retryable — never FAILED). Transport
 * failures throw StorageUnavailableError (retryable — never FAILED). Only a
 * successfully-read oversized/empty object is a content failure.
 */
export async function validateObjectSize(objectKey: string): Promise<{ valid: boolean; error?: string; metadata?: PhotoMetadata; notFound?: boolean }> {
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 not configured");
  }

  try {
    const command = new HeadObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: objectKey,
    });

    const response = await s3Client.send(command);
    const sizeBytes = response.ContentLength || 0;

    if (sizeBytes > MAX_UPLOAD_SIZE_BYTES) {
      return { valid: false, error: `File too large. Maximum size: ${(MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)).toFixed(1)}MB` };
    }

    if (sizeBytes === 0) {
      return { valid: false, error: "Uploaded file is empty" };
    }

    return { valid: true, metadata: { contentType: response.ContentType || "application/octet-stream", sizeBytes } };
  } catch (error) {
    if (isNotFoundStorageError(error)) {
      return { valid: false, notFound: true, error: "Upload not found, please retry the upload" };
    }
    throw new StorageUnavailableError();
  }
}