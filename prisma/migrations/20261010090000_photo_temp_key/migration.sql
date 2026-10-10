-- Retain the quarantine key after confirmation so the orphan reconciler
-- can remove a leftover temp object for an already-confirmed record.
-- Nullable: safe for existing rows; no backfill required.

-- AlterTable
ALTER TABLE "PhotoAsset" ADD COLUMN "tempObjectKey" TEXT;
