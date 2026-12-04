import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { createPresignedViewUrl, isR2Configured } from "@/lib/storage";
import { withRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  // Signed-URL minting is throttled like the other photo endpoints so one
  // client cannot mass-mint view URLs (fail-closed like photo mutations).
  return withRateLimit("photo-view", async (innerRequest: NextRequest) => {
    try {
    // Check R2 configuration
    if (!isR2Configured()) {
      return NextResponse.json({ error: "Photo storage not configured" }, { status: 503 });
    }

    // Authentication
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orgId = session.user.organizationId;
    const userId = session.user.id;

    // Get photo ID from query params
    const searchParams = innerRequest.nextUrl.searchParams;
    const photoId = searchParams.get("photoId");

    if (!photoId) {
      return NextResponse.json({ error: "Missing required parameter: photoId" }, { status: 400 });
    }

    // Find the photo asset
    const photoAsset = await prisma.photoAsset.findFirst({
      where: {
        id: photoId,
        organizationId: orgId,
      },
      include: {
        checkItem: { include: { job: true } },
      },
    });

    if (!photoAsset) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    // Verify photo is confirmed
    if (photoAsset.status !== "CONFIRMED") {
      return NextResponse.json({ error: "Photo not available" }, { status: 404 });
    }

    // Authorization: check if user can access this photo
    // OPS, ORG_ADMIN, SUPER_ADMIN can view all photos in their organization
    const canViewAll = ["OPS", "ORG_ADMIN", "SUPER_ADMIN", "SUBCONTRACTOR_MANAGER"].includes(session.user.role);

    if (!canViewAll) {
      // Installers can only view photos for jobs they're assigned to
      let userName = session.user.name;
      if (!userName) {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true },
        });
        userName = user?.name ?? null;
      }

      const job = photoAsset.checkItem?.job;
      if (!job || !userName || job.installerName !== userName) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    // Confirmed photos have their final object key stored
    const viewObjectKey = photoAsset.objectKey;

    // Generate presigned GET URL (10 minutes expiry)
    const viewUrl = await createPresignedViewUrl(viewObjectKey, 600);

    return NextResponse.json({
      viewUrl,
      filename: photoAsset.filename,
      contentType: photoAsset.contentType,
      sizeBytes: photoAsset.sizeBytes,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    } catch (error) {
      logger.error("photos.view_failed", { error });
      return NextResponse.json({ error: "Failed to generate view URL" }, { status: 500 });
    }
  }, { limit: 60, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}