import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getBuildInfo } from "@/lib/build-info";
import { getSystemCapabilities } from "@/lib/capabilities";
import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isDiagnosticsAuthorized(request: NextRequest): boolean {
  const env = getServerEnv();
  const secret = env.VERCEL_CRON_SECRET || env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = request.headers.get("authorization");
  const bearer =
    authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;
  const provided = bearer ?? request.headers.get("x-vercel-cron-secret");
  if (!provided) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export const GET = withRateLimit(
  "health",
  async (request: NextRequest) => {
    const start = Date.now();
    const includeDetails = isDiagnosticsAuthorized(request);
    const build = includeDetails ? getBuildInfo() : null;
    const capabilities = includeDetails ? getSystemCapabilities() : null;
    const detailFields = includeDetails && build && capabilities
      ? {
          capabilities,
          version: build.version,
          ...(build.commitSha ? { commitSha: build.commitSha } : {}),
        }
      : {};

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
        ...detailFields,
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
          ...detailFields,
        },
        { status: 503 },
      );
    }
  },
  { limit: 60 },
);
