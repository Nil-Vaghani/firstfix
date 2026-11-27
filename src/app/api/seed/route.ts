import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const isDemoMode =
    process.env.DEMO_MODE === "true" ||
    process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  if (!isDemoMode) {
    return NextResponse.json(
      { success: false, error: "Demo mode is disabled" },
      { status: 403 }
    );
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
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
