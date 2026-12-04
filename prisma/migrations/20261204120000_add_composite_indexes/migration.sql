-- CreateIndex
CREATE INDEX IF NOT EXISTS "Job_organizationId_installerName_scheduledDate_idx" ON "Job"("organizationId", "installerName", "scheduledDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PhotoAsset_status_createdAt_idx" ON "PhotoAsset"("status", "createdAt");
