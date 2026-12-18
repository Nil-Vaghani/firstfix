"use strict";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/server-auth";
import { requireCsrf } from "@/lib/csrf";
import { withRateLimit } from "@/lib/rate-limit";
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
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
      }
      const parsed = deleteUserSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Confirmation required: send { "confirm": "DELETE" }' },
          { status: 400 },
        );
      }

      const actor = session.user;
      const targetUserId = parsed.data.targetUserId ?? actor.id;
      const isSelfService = targetUserId === actor.id;
      const isAdmin = actor.role === "ORG_ADMIN" || actor.role === "SUPER_ADMIN";

      if (!isSelfService && !isAdmin) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const targetUser = await prisma.user.findFirst({
        where: { id: targetUserId, organizationId: actor.organizationId },
        select: { id: true, email: true, role: true, status: true, organizationId: true },
      });

      if (!targetUser) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      if (targetUser.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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
          return NextResponse.json(
            {
              error:
                "Cannot erase the only active organization admin. Assign another admin or delete the organization instead.",
            },
            { status: 409 },
          );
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
      return NextResponse.json({ error: "Failed to erase user account" }, { status: 500 });
    }
  },
  { limit: 5, failClosed: true },
);
