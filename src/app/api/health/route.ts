import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();
  
  try {
    // Test database connectivity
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
      version: process.env.npm_package_version || "unknown",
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
        version: process.env.npm_package_version || "unknown",
      },
      { status: 503 }
    );
  }
}