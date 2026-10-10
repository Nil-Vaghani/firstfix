"use strict";

import { NextRequest, NextResponse } from "next/server";
import { cleanupAbandonedUploads } from "@/lib/storage";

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
    const result = await cleanupAbandonedUploads();
    return NextResponse.json({
      success: true,
      cleanedCount: result.cleanedCount,
      failedCount: result.failedCount,
      message: `Cleaned up ${result.cleanedCount} abandoned uploads`,
    });
  } catch (error) {
    console.error("[Internal/Cleanup] Error:", error);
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
