import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isDemoMode } from "@/lib/demo-seed";
import { requireCsrf } from "@/lib/csrf";
import { getServerSession } from "@/lib/server-auth";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_ROLES = new Set(["ORG_ADMIN", "SUPER_ADMIN"]);

function hasValidSeedBearer(request: NextRequest): boolean {
  const secret =
    process.env.SEED_SECRET || process.env.VERCEL_CRON_SECRET || process.env.CRON_SECRET;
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
  if (process.env.VERCEL_ENV === "production" || !isDemoMode()) {
    return NextResponse.json(
      { success: false, error: "Demo mode is disabled" },
      { status: 403 },
    );
  }

  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  const authorizedBySecret = hasValidSeedBearer(request);
  if (!authorizedBySecret) {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (!ADMIN_ROLES.has(session.user.role)) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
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
    return NextResponse.json({ success: false, error: "Seed failed" }, { status: 500 });
  }
}
