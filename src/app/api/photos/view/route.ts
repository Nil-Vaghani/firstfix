import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { createPresignedViewUrl, isR2Configured } from "@/lib/storage";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  return withRateLimit("photo-view", async (innerRequest: NextRequest) => {
    try {
    if (!isR2Configured()) {
      return problemResponse({ status: 503, detail: "Photo storage not configured", instance: "/api/photos/view" });
    }

    const session = await getServerSession();
    if (!session) {
      return problemResponse({ status: 401, detail: "Unauthorized", instance: "/api/photos/view" });
    }

    const orgId = session.user.organizationId;
    const userId = session.user.id;

    const searchParams = innerRequest.nextUrl.searchParams;
    const photoId = searchParams.get("photoId");

    if (!photoId) {
      return problemResponse({ status: 400, detail: "Missing required parameter: photoId", instance: "/api/photos/view" });
    }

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
      return problemResponse({ status: 404, detail: "Photo not found", instance: "/api/photos/view" });
    }

    if (photoAsset.status !== "CONFIRMED") {
      return problemResponse({ status: 404, detail: "Photo not available", instance: "/api/photos/view" });
    }

    const canViewAll = ["OPS", "ORG_ADMIN", "SUPER_ADMIN"].includes(session.user.role);

    if (!canViewAll) {
      const job = photoAsset.checkItem?.job;
      if (!job || !job.installerId || job.installerId !== userId) {
        return problemResponse({ status: 403, detail: "Forbidden", instance: "/api/photos/view" });
      }
    }

    const viewObjectKey = photoAsset.objectKey;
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
      return problemResponse({ status: 500, detail: "Failed to generate view URL", instance: "/api/photos/view" });
    }
  }, { limit: 60, failClosed: true })(request);
}