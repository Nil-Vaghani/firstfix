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
      version: process.env.npm_package_version || "unknown",
    });
  } catch (error) {
    const latency = Date.now() - start;
    
    return NextResponse.json(
      {
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        database: {
          connected: false,
          latencyMs: latency,
          error: error instanceof Error ? error.message : "Unknown error",
        },
        version: process.env.npm_package_version || "unknown",
      },
      { status: 503 }
    );
  }
}