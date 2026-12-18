import { prisma } from "./db";
import { deleteObject, isR2Configured } from "./storage";
import { logger } from "./logger";

const RETENTION_BATCH_LIMIT = 100;

export interface RetentionResult {
  prunedPhotos: number;
  failedPhotos: number;
  prunedAuditLogs: number;
}

export function parseRetentionDays(raw: string | undefined): number | null {
  if (!raw || !raw.trim()) return null;
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

/**
 * Enforce optional PHOTO_RETENTION_DAYS and AUDIT_LOG_RETENTION_DAYS policies.
 * When unset (default), data is kept forever.
 */
export async function enforceDataRetention(
  env: Record<string, string | undefined> = process.env,
  removeObjectFn: (key: string) => Promise<boolean> = deleteObject,
): Promise<RetentionResult> {
  const result: RetentionResult = {
    prunedPhotos: 0,
    failedPhotos: 0,
    prunedAuditLogs: 0,
  };

  const photoDays = parseRetentionDays(env.PHOTO_RETENTION_DAYS);
  if (photoDays !== null) {
    const cutoff = new Date(Date.now() - photoDays * 24 * 60 * 60 * 1000);
    const expiredPhotos = await prisma.photoAsset.findMany({
      where: { createdAt: { lt: cutoff } },
      select: { id: true, objectKey: true, tempObjectKey: true, checkItemId: true },
      orderBy: { createdAt: "asc" },
      take: RETENTION_BATCH_LIMIT,
    });

    const storageEnabled = isR2Configured();
    for (const asset of expiredPhotos) {
      try {
        if (storageEnabled) {
          if (asset.objectKey) {
            const removed = await removeObjectFn(asset.objectKey);
            if (!removed) {
              result.failedPhotos++;
              continue;
            }
          }
          if (asset.tempObjectKey) {
            await removeObjectFn(asset.tempObjectKey);
          }
        }

        await prisma.$transaction([
          ...(asset.checkItemId
            ? [
                prisma.checkItem.updateMany({
                  where: { id: asset.checkItemId, photoId: asset.id },
                  data: { photoId: null, photoData: null },
                }),
              ]
            : []),
          prisma.photoAsset.delete({ where: { id: asset.id } }),
        ]);
        result.prunedPhotos++;
      } catch (error) {
        logger.error("retention.photo_prune_failed", { assetId: asset.id, error });
        result.failedPhotos++;
      }
    }
  }

  const auditDays = parseRetentionDays(env.AUDIT_LOG_RETENTION_DAYS);
  if (auditDays !== null) {
    const cutoff = new Date(Date.now() - auditDays * 24 * 60 * 60 * 1000);
    const deleted = await prisma.auditLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    result.prunedAuditLogs = deleted.count;
  }

  return result;
}
