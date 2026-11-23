import { NextResponse } from "next/server";
import { ensureDemoSeed } from "@/lib/demo-seed";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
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
