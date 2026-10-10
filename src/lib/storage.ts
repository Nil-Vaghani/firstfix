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
    return { valid: false, error: "Failed to validate image" };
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
    return null;
  }
}

/**
 * Copy uploaded object from temp/quarantine key to final immutable key
 * This prevents replay attacks since the presigned URL only works for the temp key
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
    return false;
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

/**
 * Safe cleanup process for expired PENDING uploads and abandoned quarantine objects.
 *
 * This function:
 * - Selects only PhotoAsset records with status PENDING older than `maxAgeMs`
 *   (CONFIRMED/UPLOADED/FAILED records — i.e. final objects — are never selected)
 * - Deletes the corresponding temporary objects from R2 (only `/temp/` keys)
 * - Removes the PhotoAsset database record via a conditional delete guarded on
 *   `status: PENDING`, so a concurrent confirmation that flips the record to
 *   CONFIRMED wins the race and the cleanup skips it instead of corrupting it
 * - Is idempotent and safe to retry (deleting already-deleted objects is a no-op;
 *   already-deleted records match zero rows and are skipped)
 * - Processes at most CLEANUP_BATCH_LIMIT records per run (bounded)
 * - Never deletes R2 objects whose key is not a `/temp/` quarantine key
 * - If the R2 delete fails, the DB record is kept so a later run can retry
 *   (no orphaned temp objects); if the conditional DB delete matches zero rows,
 *   a concurrent confirmation won the race and the record is left alone
 *
 * A typical deployment would run this as a scheduled job (e.g., via Vercel Cron Jobs,
 * a background worker, or a cron daemon). Configuration:
 *   - PENDING_CLEANUP_MAX_AGE_MS: maximum age for a PENDING upload before cleanup (default: 1 hour)
 *   - The temp object key format is: orgId/jobId/checkId/temp/{uuid}.{ext}
 *
 * @returns {Object} Summary of the cleanup operation
 *   - cleanedCount: number of PhotoAsset records deleted
 *   - failedCount: number of failures encountered
 */
export async function cleanupAbandonedUploads(maxAgeMs?: number): Promise<{ cleanedCount: number; failedCount: number }> {
  const configured = Number(process.env.PENDING_CLEANUP_MAX_AGE_MS);
  const ageLimit = maxAgeMs ?? (Number.isFinite(configured) && configured > 0 ? configured : 60 * 60 * 1000); // 1 hour default
  const cutoff = new Date(Date.now() - ageLimit);

  try {
    // Only expired PENDING records. CONFIRMED final objects are never selected.
    // Active (recent) uploads are excluded by the age gate.
    const pendingAssets = await prisma.photoAsset.findMany({
      where: { status: "PENDING", createdAt: { lt: cutoff } },
      select: { id: true, objectKey: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: CLEANUP_BATCH_LIMIT,
    });

    let cleanedCount = 0;
    let failedCount = 0;

    for (const asset of pendingAssets) {
      try {
        if (asset.objectKey && asset.objectKey.includes("/temp/")) {
          // Delete the temp object from R2 first. If this fails, keep the DB
          // record so a later run retries instead of orphaning the object.
          const r2Deleted = await deleteTempObject(asset.objectKey).catch(() => false);
          if (!r2Deleted) {
            console.error("[Cleanup] Failed to delete temp object, will retry:", asset.id);
            failedCount++;
            continue;
          }
        } else {
          // No quarantine key: nothing in R2 to remove. Only the stale DB row
          // is removed below (no R2 object is touched on this path).
          console.warn("[Cleanup] Expired PENDING record without /temp/ key:", asset.id);
        }
        // Conditional delete: matches only if still PENDING. A concurrent
        // confirmation flips the record to CONFIRMED first and wins the race;
        // then this matches zero rows and the confirmed record is preserved.
        const deleted = await prisma.photoAsset.deleteMany({
          where: { id: asset.id, status: "PENDING" },
        });
        if (deleted.count === 1) {
          cleanedCount++;
        }
        // count === 0: raced with confirmation (record now CONFIRMED) or
        // already cleaned — leave it alone, not a failure.
      } catch (error) {
        console.error("[Cleanup] Failed to cleanup abandoned upload:", asset.id, error);
        failedCount++;
      }
    }

    return { cleanedCount, failedCount };
  } catch (error) {
    console.error("[Cleanup] Error during abandoned upload cleanup:", error);
    return { cleanedCount: 0, failedCount: 1 };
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
 * Returns the metadata if valid, or null if the object exceeds the size limit.
 */
export async function validateObjectSize(objectKey: string): Promise<{ valid: boolean; error?: string; metadata?: PhotoMetadata }> {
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
    return { valid: false, error: "Failed to validate object size" };
  }
}