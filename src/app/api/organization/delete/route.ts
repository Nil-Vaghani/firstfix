"use strict";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { requireCsrf } from "@/lib/csrf";
import { withRateLimit } from "@/lib/rate-limit";
import { deleteObject, isR2Configured } from "@/lib/storage";
import { problemResponse } from "@/lib/errors";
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
        return problemResponse({ status: 401, detail: "Unauthorized", instance: "/api/organization/delete" });
      }

      if (session.user.role !== "ORG_ADMIN" && session.user.role !== "SUPER_ADMIN") {
        return problemResponse({ status: 403, detail: "Forbidden", instance: "/api/organization/delete" });
      }

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return problemResponse({ status: 400, detail: "Invalid JSON payload", instance: "/api/organization/delete" });
      }
      const parsed = deleteOrgSchema.safeParse(body);
      if (!parsed.success) {
        return problemResponse({ status: 400, detail: "confirmSlug is required", instance: "/api/organization/delete" });
      }

      const org = await prisma.organization.findUnique({
        where: { id: session.user.organizationId },
        select: { id: true, slug: true },
      });

      if (!org) {
        return problemResponse({ status: 404, detail: "Organization not found", instance: "/api/organization/delete" });
      }

      if (parsed.data.confirmSlug !== org.slug) {
        return problemResponse({
          status: 400,
          detail: "Typed confirmation does not match organization slug",
          instance: "/api/organization/delete",
        });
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
            return problemResponse({
              status: 502,
              detail: "Failed to remove organization media from storage, please retry",
              instance: "/api/organization/delete",
            });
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
      return problemResponse({ status: 500, detail: "Failed to delete organization", instance: "/api/organization/delete" });
    }
  },
  { limit: 3, failClosed: true },
);
