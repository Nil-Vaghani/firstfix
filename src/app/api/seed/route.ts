import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isDemoMode } from "@/lib/demo-seed";
import { requireCsrf } from "@/lib/csrf";
import { getServerSession } from "@/lib/server-auth";
import { getServerEnv } from "@/lib/env";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_ROLES = new Set(["ORG_ADMIN", "SUPER_ADMIN"]);

function hasValidSeedBearer(request: NextRequest): boolean {
  const env = getServerEnv();
  const secret = env.SEED_SECRET || env.VERCEL_CRON_SECRET || env.CRON_SECRET;
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!isDemoMode()) {
    return problemResponse({
      status: 403,
      detail: "Demo mode is disabled",
      instance: "/api/seed",
      extensions: { success: false },
    });
  }

  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  const authorizedBySecret = hasValidSeedBearer(request);
  if (!authorizedBySecret) {
    const session = await getServerSession();
    if (!session) {
      return problemResponse({ status: 401, detail: "Unauthorized", instance: "/api/seed", extensions: { success: false } });
    }
    if (!ADMIN_ROLES.has(session.user.role)) {
      return problemResponse({ status: 403, detail: "Forbidden", instance: "/api/seed", extensions: { success: false } });
    }
  }

  try {
    const { ensureDemoSeed } = await import("@/lib/demo-seed");
    await ensureDemoSeed();
    const [users, jobs, orgs] = await Promise.all([
      prisma.user.count(),
      prisma.job.count(),
      prisma.organization.count(),
    ]);

    return NextResponse.json({
      success: true,
      message: "Demo seed completed",
      counts: { users, jobs, organizations: orgs },
    });
  } catch (err) {
    logger.error("seed.failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return problemResponse({ status: 500, detail: "Seed failed", instance: "/api/seed", extensions: { success: false } });
  }
}
