import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getBuildInfo } from "@/lib/build-info";
import { getSystemCapabilities } from "@/lib/capabilities";
import { logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withRateLimit(
  "health",
  async (_request: NextRequest) => {
    const start = Date.now();
    const build = getBuildInfo();
    const capabilities = getSystemCapabilities();
    const buildFields = {
      version: build.version,
      ...(build.commitSha ? { commitSha: build.commitSha } : {}),
    };

    try {
      // Strictly read-only database connectivity probe (never mutates state)
      await prisma.$queryRaw`SELECT 1`;

      const latency = Date.now() - start;

      return NextResponse.json({
        status: "healthy",
        timestamp: new Date().toISOString(),
        database: {
          connected: true,
          latencyMs: latency,
        },
        // Shared PostgreSQL backend also backs throttling: a healthy probe
        // means rate limiting is enforced (active), not unverified.
        rateLimitBackend: "active",
        capabilities,
        ...buildFields,
      });
    } catch (error) {
      const latency = Date.now() - start;

      // Sanitized: log the detail server-side, return a generic message.
      // Database error text may contain connection details and must never
      // reach clients. The rate-limit backend shares this database, so
      // `database.connected: false` also means throttling is unverified.
      logger.error("health.db_probe_failed", {
        message: error instanceof Error ? error.message : "unknown",
      });
      return NextResponse.json(
        {
          status: "unhealthy",
          timestamp: new Date().toISOString(),
          database: {
            connected: false,
            latencyMs: latency,
          },
          rateLimitBackend: "unverified",
          capabilities,
          ...buildFields,
        },
        { status: 503 },
      );
    }
  },
  { limit: 60 },
);
