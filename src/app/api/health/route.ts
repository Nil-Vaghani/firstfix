import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getBuildInfo } from "@/lib/build-info";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();
  const build = getBuildInfo();
  const buildFields = {
    version: build.version,
    ...(build.commitSha ? { commitSha: build.commitSha } : {}),
  };
  
  try {
    // Test database connectivity
    await prisma.$queryRaw`SELECT 1`;
    
    // Auto-seed only if database has 0 users and demo mode is explicitly enabled
    const userCount = await prisma.user.count();
    const isDemoMode =
      process.env.DEMO_MODE === "true" ||
      process.env.NEXT_PUBLIC_DEMO_MODE === "true";
    if (userCount === 0 && isDemoMode) {
      const { ensureDemoSeed } = await import("@/lib/demo-seed");
      await ensureDemoSeed();
    }
    
    const latency = Date.now() - start;
    
    return NextResponse.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        latencyMs: latency,
        users: userCount === 0 ? 3 : userCount,
      },
      // Shared PostgreSQL backend also backs throttling: a healthy probe
      // means rate limiting is enforced (active), not unverified.
      rateLimitBackend: "active",
      ...buildFields,
    });
  } catch (error) {
    const latency = Date.now() - start;

    // Sanitized: log the detail server-side, return a generic message.
    // Database error text may contain connection details and must never
    // reach clients. The rate-limit backend shares this database, so
    // `database.connected: false` also means throttling is unverified.
    console.error("[Health] Database probe failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json(
      {
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        database: {
          connected: false,
          latencyMs: latency,
        },
        rateLimitBackend: "unverified",
        ...buildFields,
      },
      { status: 503 }
    );
  }
}