-- Expand-Contract Step 1 (Expand): Add nullable installerId FK on Job
-- referencing User(id) with ON DELETE SET NULL, plus composite index for
-- installer dashboard queries. Keep installerName intact for backward
-- compatibility during rolling deploys and print/snapshot views.

ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "installerId" TEXT;

CREATE INDEX IF NOT EXISTS "Job_organizationId_installerId_idx"
  ON "Job"("organizationId", "installerId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Job_installerId_fkey'
  ) THEN
    ALTER TABLE "Job"
      ADD CONSTRAINT "Job_installerId_fkey"
      FOREIGN KEY ("installerId") REFERENCES "User"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Backfill installerId only where (organizationId, installerName) maps
-- unambiguously to a single User row within the same organization.
WITH unique_org_users AS (
  SELECT "organizationId", "name", MIN("id") AS "userId"
  FROM "User"
  WHERE "name" IS NOT NULL
  GROUP BY "organizationId", "name"
  HAVING COUNT(*) = 1
)
UPDATE "Job" j
SET "installerId" = u."userId"
FROM unique_org_users u
WHERE j."installerId" IS NULL
  AND j."organizationId" = u."organizationId"
  AND j."installerName" = u."name";
