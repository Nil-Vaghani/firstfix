import { NextRequest, NextResponse } from "next/server";
import { withRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liveness probe: process is up and serving HTTP requests (no DB call). */
export const GET = withRateLimit(
  "healthz",
  async (_request: NextRequest) => {
    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  },
  { limit: 120 },
);
