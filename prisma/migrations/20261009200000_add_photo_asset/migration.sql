-- CreateEnum
CREATE TYPE "PhotoStatus" AS ENUM ('PENDING', 'UPLOADED', 'CONFIRMED', 'FAILED');

-- CreateTable
CREATE TABLE "PhotoAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT NOT NULL,
    "jobId" TEXT,
    "checkItemId" TEXT,
    "uploadedById" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "status" "PhotoStatus" NOT NULL DEFAULT 'PENDING',
    "uploadedAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PhotoAsset_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PhotoAsset_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PhotoAsset_checkItemId_fkey" FOREIGN KEY ("checkItemId") REFERENCES "CheckItem"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PhotoAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Add photoId column to CheckItem
ALTER TABLE "CheckItem" ADD COLUMN "photoId" TEXT;

-- CreateIndexes
CREATE UNIQUE INDEX "PhotoAsset_objectKey_key" ON "PhotoAsset"("objectKey");
CREATE UNIQUE INDEX "PhotoAsset_checkItemId_key" ON "PhotoAsset"("checkItemId");
CREATE INDEX "PhotoAsset_organizationId_idx" ON "PhotoAsset"("organizationId");
CREATE INDEX "PhotoAsset_jobId_idx" ON "PhotoAsset"("jobId");
CREATE INDEX "PhotoAsset_checkItemId_idx" ON "PhotoAsset"("checkItemId");
CREATE INDEX "PhotoAsset_uploadedById_idx" ON "PhotoAsset"("uploadedById");
CREATE INDEX "PhotoAsset_status_idx" ON "PhotoAsset"("status");
CREATE UNIQUE INDEX "CheckItem_photoId_key" ON "CheckItem"("photoId");
CREATE INDEX "CheckItem_photoId_idx" ON "CheckItem"("photoId");