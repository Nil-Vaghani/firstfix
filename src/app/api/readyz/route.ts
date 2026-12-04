import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Readiness probe: read-only database connectivity check (`SELECT 1`). */
export const GET = withRateLimit(
  "readyz",
  async (_request: NextRequest) => {
    const start = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      return NextResponse.json({
        status: "ready",
        timestamp: new Date().toISOString(),
        database: {
          connected: true,
          latencyMs: Date.now() - start,
        },
      });
    } catch (error) {
      logger.error("readyz.db_probe_failed", {
        message: error instanceof Error ? error.message : "unknown",
      });
      return NextResponse.json(
        {
          status: "unready",
          timestamp: new Date().toISOString(),
          database: {
            connected: false,
            latencyMs: Date.now() - start,
          },
        },
        { status: 503 },
      );
    }
  },
  { limit: 60 },
);
