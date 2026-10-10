-- Fix INT4 overflow in the shared rate-limit store: windowStart holds
-- unix-millisecond window starts (~1.8e12), which exceed PostgreSQL INTEGER
-- max (2147483647) and made every counter write fail. Forward-only lossless
-- widening to BIGINT; existing values and counter keys are preserved exactly.

-- AlterTable
ALTER TABLE "RateLimitCounter" ALTER COLUMN "windowStart" TYPE BIGINT;
