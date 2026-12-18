"use strict";

import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logAnonymousAudit } from "@/lib/audit";
import { logger } from "@/lib/logger";

const verifySchema = z.object({
  token: z.string().trim().min(1, "Verification token is required").max(256),
});

function hashVerifyToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: NextRequest) {
  return withRateLimit("verify-email", async (innerRequest: NextRequest) => {
    try {
      let body: unknown;
      try {
        body = await innerRequest.json();
      } catch {
        return NextResponse.json({ message: "Invalid JSON payload" }, { status: 400 });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ message: "Invalid request payload" }, { status: 400 });
      }

      const parsed = verifySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ message: "Verification token is required" }, { status: 400 });
      }

      const tokenHash = hashVerifyToken(parsed.data.token);
      const record = await prisma.verificationToken.findUnique({
        where: { token: tokenHash },
      });

      if (
        !record ||
        !record.identifier.startsWith("verify:") ||
        record.expires < new Date()
      ) {
        return problemResponse({
          status: 400,
          detail: "Invalid or expired verification token",
          instance: "/api/verify-email",
        });
      }

      const email = record.identifier.slice("verify:".length);
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ message: "Invalid or expired verification token" }, { status: 400 });
      }

      const verifiedUser = await prisma.$transaction(async (tx) => {
        // Single-use claim: delete the token first so concurrent requests fail.
        const deleted = await tx.verificationToken.deleteMany({
          where: { token: tokenHash },
        });
        if (deleted.count !== 1) {
          throw new Error("TOKEN_ALREADY_USED");
        }

        return tx.user.update({
          where: { id: user.id },
          data: {
            emailVerified: new Date(),
            status: user.status === "PENDING_VERIFICATION" ? "ACTIVE" : user.status,
          },
          select: { id: true, organizationId: true },
        });
      });

      await logAnonymousAudit({
        organizationId: verifiedUser.organizationId,
        userId: verifiedUser.id,
        action: "EMAIL_VERIFY",
        entity: "User",
        entityId: verifiedUser.id,
        requestHeaders: innerRequest.headers,
      });

      return NextResponse.json({ message: "Email verified successfully" }, { status: 200 });
    } catch (error) {
      if (error instanceof Error && error.message === "TOKEN_ALREADY_USED") {
        return NextResponse.json({ message: "Invalid or expired verification token" }, { status: 400 });
      }
      logger.error("verify_email.failed", { error });
      return NextResponse.json({ message: "Verification failed" }, { status: 500 });
    }
  }, { limit: 10, failClosed: true })(request);
}
