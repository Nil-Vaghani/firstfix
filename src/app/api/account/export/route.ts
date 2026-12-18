"use strict";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { withRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GDPR Art. 15 / 20 — Authenticated user data export (JSON download).
 * Strictly scoped to the authenticated user's id and organizationId.
 * Never exports passwordHash or internal storage keys.
 */
export const GET = withRateLimit(
  "account-export",
  async (request: NextRequest) => {
    try {
      const session = await getServerSession();
      if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const { id: userId, organizationId } = session.user;

      const user = await prisma.user.findFirst({
        where: { id: userId, organizationId },
        select: {
          id: true,
          email: true,
          emailVerified: true,
          name: true,
          role: true,
          status: true,
          organizationId: true,
          createdAt: true,
          updatedAt: true,
          lastLoginAt: true,
          organization: {
            select: { id: true, name: true, slug: true },
          },
        },
      });

      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      const [photoAssets, auditLogs, assignedJobs] = await Promise.all([
        prisma.photoAsset.findMany({
          where: { uploadedById: userId, organizationId },
          select: {
            id: true,
            jobId: true,
            checkItemId: true,
            filename: true,
            contentType: true,
            sizeBytes: true,
            status: true,
            createdAt: true,
            confirmedAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 1000,
        }),
        prisma.auditLog.findMany({
          where: { userId, organizationId },
          select: {
            id: true,
            action: true,
            entity: true,
            entityId: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 1000,
        }),
        user.name
          ? prisma.job.findMany({
              where: { organizationId, installerName: user.name },
              select: {
                id: true,
                jobNumber: true,
                type: true,
                status: true,
                scheduledDate: true,
                createdAt: true,
              },
              orderBy: { scheduledDate: "desc" },
              take: 500,
            })
          : Promise.resolve([]),
      ]);

      await logAudit(
        {
          action: "GDPR_DATA_EXPORT",
          entity: "User",
          entityId: userId,
        },
        request.headers,
      );

      const payload = {
        exportedAt: new Date().toISOString(),
        user,
        assignedJobs,
        photoAssets,
        auditLogs,
      };

      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="firstfix-data-export.json"',
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      logger.error("account.export_failed", { error });
      return NextResponse.json({ error: "Failed to export account data" }, { status: 500 });
    }
  },
  { limit: 10, failClosed: true },
);
