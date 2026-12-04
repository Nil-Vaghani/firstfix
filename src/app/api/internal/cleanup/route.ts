"use strict";

import { NextRequest, NextResponse } from "next/server";
import { reconcilePhotoOrphans } from "@/lib/storage";
import { pruneRateLimitCounters } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

// Server-only secret. Vercel Cron sends `Authorization: Bearer <secret>`
// automatically when CRON_SECRET / VERCEL_CRON_SECRET is configured.
// The route refuses to run when no secret is configured instead of
// silently serving unauthenticated requests.
const CRON_SECRET = process.env.VERCEL_CRON_SECRET || process.env.CRON_SECRET;

function isAuthorized(request: NextRequest): boolean {
  if (!CRON_SECRET) return false;
  const authHeader = request.headers.get("authorization");
  const bearer =
    authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;
  const headerSecret = request.headers.get("x-vercel-cron-secret");
  const provided = bearer ?? headerSecret;
  // NOTE: secrets must never be accepted via URL query parameters —
  // they end up in access logs and history.
  return provided === CRON_SECRET;
}

export async function GET(request: NextRequest) {
  if (!CRON_SECRET) {
    return NextResponse.json({ error: "Cleanup not configured" }, { status: 503 });
  }

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Full reconciliation: leftover-temp removal for confirmed records plus
    // expired-PENDING cleanup with final-object recovery. Idempotent, bounded,
    // and safe to retry; CONFIRMED finals are never deleted.
    const [result, prunedCounters] = await Promise.all([
      reconcilePhotoOrphans(),
      pruneRateLimitCounters().catch((err) => {
        logger.error("cleanup.prune_rate_limit_failed", { error: err });
        return 0;
      }),
    ]);
    return NextResponse.json({
      success: true,
      cleanedCount: result.cleanedCount,
      recoveredCount: result.recoveredCount,
      failedCount: result.failedCount,
      reportedCount: result.reportedCount,
      prunedCounters,
      message: `Cleaned up ${result.cleanedCount} abandoned uploads, recovered ${result.recoveredCount}, pruned ${prunedCounters} rate-limit counters`,
    });
  } catch (error) {
    logger.error("cleanup.route_failed", { error });
    return NextResponse.json(
      { error: "Failed to run cleanup" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  // POST method also goes through the same handler
  return GET(request);
}
