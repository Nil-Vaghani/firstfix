"use strict";

import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { reconcilePhotoOrphans } from "@/lib/storage";
import { pruneRateLimitCounters } from "@/lib/rate-limit";
import { enforceDataRetention } from "@/lib/retention";
import { getServerEnv } from "@/lib/env";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

// Server-only secret. Vercel Cron sends `Authorization: Bearer <secret>`
// automatically when CRON_SECRET / VERCEL_CRON_SECRET is configured.
// The route refuses to run when no secret is configured instead of
// silently serving unauthenticated requests.
function getCronSecret(): string | undefined {
  const env = getServerEnv();
  return env.VERCEL_CRON_SECRET || env.CRON_SECRET;
}

function isAuthorized(request: NextRequest, secret: string): boolean {
  const authHeader = request.headers.get("authorization");
  const bearer =
    authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;
  const headerSecret = request.headers.get("x-vercel-cron-secret");
  const provided = bearer ?? headerSecret;
  if (!provided) return false;
  // NOTE: secrets must never be accepted via URL query parameters —
  // they end up in access logs and history.
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const secret = getCronSecret();
  if (!secret) {
    return problemResponse({ status: 503, detail: "Cleanup not configured", instance: "/api/internal/cleanup" });
  }

  if (!isAuthorized(request, secret)) {
    return problemResponse({ status: 401, detail: "Unauthorized", instance: "/api/internal/cleanup" });
  }

  try {
    // Full reconciliation: leftover-temp removal for confirmed records plus
    // expired-PENDING cleanup with final-object recovery. Idempotent, bounded,
    // and safe to retry; CONFIRMED finals are never deleted.
    const [result, prunedCounters, retention] = await Promise.all([
      reconcilePhotoOrphans(),
      pruneRateLimitCounters().catch((err) => {
        logger.error("cleanup.prune_rate_limit_failed", { error: err });
        return 0;
      }),
      enforceDataRetention().catch((err) => {
        logger.error("cleanup.retention_failed", { error: err });
        return { prunedPhotos: 0, failedPhotos: 0, prunedAuditLogs: 0 };
      }),
    ]);
    return NextResponse.json({
      success: true,
      cleanedCount: result.cleanedCount,
      recoveredCount: result.recoveredCount,
      failedCount: result.failedCount,
      reportedCount: result.reportedCount,
      prunedCounters,
      prunedPhotos: retention.prunedPhotos,
      prunedAuditLogs: retention.prunedAuditLogs,
      message: `Cleaned up ${result.cleanedCount} abandoned uploads, recovered ${result.recoveredCount}, pruned ${prunedCounters} rate-limit counters`,
    });
  } catch (error) {
    logger.error("cleanup.route_failed", { error });
    return problemResponse({ status: 500, detail: "Failed to run cleanup", instance: "/api/internal/cleanup" });
  }
}

export async function POST(request: NextRequest) {
  // POST method also goes through the same handler
  return GET(request);
}
