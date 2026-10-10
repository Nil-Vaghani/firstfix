-- Enforce uniqueness on RateLimitCounter.key so concurrent rate-limit
-- increments serialize via atomic upsert instead of racing read-then-write.
-- The redundant non-unique index is replaced by the unique index.

-- DropIndex
DROP INDEX "RateLimitCounter_key_idx";

-- CreateIndex
CREATE UNIQUE INDEX "RateLimitCounter_key_key" ON "RateLimitCounter"("key");
