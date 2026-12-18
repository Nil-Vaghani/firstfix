"use strict";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { requireCsrf } from "@/lib/csrf";
import { withRateLimit } from "@/lib/rate-limit";
import { deleteObject, isR2Configured } from "@/lib/storage";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deleteOrgSchema = z.object({
  confirmSlug: z.string().trim().min(1).max(64),
});

function clearAuthCookies(response: NextResponse): void {
  const names = [
    "firstfix_session",
    "__Secure-authjs.session-token",
    "authjs.session-token",
    "__Secure-next-auth.session-token",
    "next-auth.session-token",
  ];
  for (const name of names) {
    response.cookies.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || name.startsWith("__Secure-"),
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });
  }
}

/**
 * GDPR Art. 17 — Full organization deletion by ORG_ADMIN / SUPER_ADMIN.
 * Deletes S3/R2 objects first so no orphan media remains if storage fails,
 * then deletes the Organization (cascading DB rows).
 */
export const POST = withRateLimit(
  "organization-delete",
  async (request: NextRequest) => {
    try {
      const csrfError = requireCsrf(request);
      if (csrfError) return csrfError;

      const session = await getServerSession();
      if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      if (session.user.role !== "ORG_ADMIN" && session.user.role !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
      }
      const parsed = deleteOrgSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "confirmSlug is required" }, { status: 400 });
      }

      const org = await prisma.organization.findUnique({
        where: { id: session.user.organizationId },
        select: { id: true, slug: true },
      });

      if (!org) {
        return NextResponse.json({ error: "Organization not found" }, { status: 404 });
      }

      if (parsed.data.confirmSlug !== org.slug) {
        return NextResponse.json(
          { error: "Typed confirmation does not match organization slug" },
          { status: 400 },
        );
      }

      // 1. Delete all S3/R2 objects belonging to this organization first.
      const assets = await prisma.photoAsset.findMany({
        where: { organizationId: org.id },
        select: { id: true, objectKey: true, tempObjectKey: true },
      });

      if (assets.length > 0 && isR2Configured()) {
        const keysToDelete = new Set<string>();
        for (const asset of assets) {
          if (asset.objectKey) keysToDelete.add(asset.objectKey);
          if (asset.tempObjectKey) keysToDelete.add(asset.tempObjectKey);
        }

        for (const key of keysToDelete) {
          const ok = await deleteObject(key);
          if (!ok) {
            logger.error("organization.delete_storage_failed", { organizationId: org.id });
            return NextResponse.json(
              { error: "Failed to remove organization media from storage, please retry" },
              { status: 502 },
            );
          }
        }
      }

      // 2. Delete organization (cascades users, jobs, checks, visits, photos, audit logs).
      await prisma.$transaction(async (tx) => {
        await tx.organization.delete({
          where: { id: org.id },
        });
      });

      logger.info("organization.deleted", { organizationId: org.id });

      const response = NextResponse.json({
        success: true,
        message: "Organization and all associated data deleted",
      });
      clearAuthCookies(response);
      return response;
    } catch (error) {
      logger.error("organization.delete_failed", { error });
      return NextResponse.json({ error: "Failed to delete organization" }, { status: 500 });
    }
  },
  { limit: 3, failClosed: true },
);
