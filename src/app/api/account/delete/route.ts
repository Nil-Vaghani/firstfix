"use strict";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { requireCsrf } from "@/lib/csrf";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deleteUserSchema = z.object({
  targetUserId: z.string().trim().min(1).max(64).optional(),
  confirm: z.literal("DELETE"),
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
 * GDPR Art. 17 — User erasure via anonymization (preserves PhotoAsset & AuditLog integrity).
 * Supports self-service deletion or admin-initiated deletion within the same organization.
 */
export const POST = withRateLimit(
  "account-delete",
  async (request: NextRequest) => {
    try {
      const csrfError = requireCsrf(request);
      if (csrfError) return csrfError;

      const session = await getServerSession();
      if (!session) {
        return problemResponse({ status: 401, detail: "Unauthorized", instance: "/api/account/delete" });
      }

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return problemResponse({ status: 400, detail: "Invalid JSON payload", instance: "/api/account/delete" });
      }
      const parsed = deleteUserSchema.safeParse(body);
      if (!parsed.success) {
        return problemResponse({
          status: 400,
          detail: 'Confirmation required: send { "confirm": "DELETE" }',
          instance: "/api/account/delete",
        });
      }

      const actor = session.user;
      const targetUserId = parsed.data.targetUserId ?? actor.id;
      const isSelfService = targetUserId === actor.id;
      const isAdmin = actor.role === "ORG_ADMIN" || actor.role === "SUPER_ADMIN";

      if (!isSelfService && !isAdmin) {
        return problemResponse({ status: 403, detail: "Forbidden", instance: "/api/account/delete" });
      }

      const targetUser = await prisma.user.findFirst({
        where: { id: targetUserId, organizationId: actor.organizationId },
        select: { id: true, email: true, role: true, status: true, organizationId: true },
      });

      if (!targetUser) {
        return problemResponse({ status: 404, detail: "User not found", instance: "/api/account/delete" });
      }

      if (targetUser.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
        return problemResponse({ status: 403, detail: "Forbidden", instance: "/api/account/delete" });
      }

      // Prevent leaving an organization without any active ORG_ADMIN.
      if (targetUser.role === "ORG_ADMIN" && targetUser.status === "ACTIVE") {
        const otherActiveAdmins = await prisma.user.count({
          where: {
            organizationId: actor.organizationId,
            role: "ORG_ADMIN",
            status: "ACTIVE",
            id: { not: targetUser.id },
          },
        });
        if (otherActiveAdmins === 0) {
          return problemResponse({
            status: 409,
            detail:
              "Cannot erase the only active organization admin. Assign another admin or delete the organization instead.",
            instance: "/api/account/delete",
          });
        }
      }

      const redactedEmail = `deleted-${targetUser.id}@redacted.invalid`;

      await prisma.$transaction(async (tx) => {
        await tx.session.deleteMany({ where: { userId: targetUser.id } });
        await tx.account.deleteMany({ where: { userId: targetUser.id } });
        await tx.verificationToken.deleteMany({
          where: {
            identifier: { in: [targetUser.email, `verify:${targetUser.email}`] },
          },
        });

        await tx.user.update({
          where: { id: targetUser.id },
          data: {
            email: redactedEmail,
            name: "Deleted User",
            passwordHash: null,
            emailVerified: null,
            status: "INACTIVE",
            failedLoginAttempts: 0,
            lockedUntil: null,
            tokenVersion: { increment: 1 },
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: actor.organizationId,
            userId: actor.id,
            action: "USER_ERASE",
            entity: "User",
            entityId: targetUser.id,
            metadata: {
              selfService: isSelfService,
              anonymized: true,
            },
          },
        });
      });

      const response = NextResponse.json({
        success: true,
        message: "User account anonymized and deactivated",
      });
      if (isSelfService) {
        clearAuthCookies(response);
      }
      return response;
    } catch (error) {
      logger.error("account.delete_failed", { error });
      return problemResponse({ status: 500, detail: "Failed to erase user account", instance: "/api/account/delete" });
    }
  },
  { limit: 5, failClosed: true },
);
