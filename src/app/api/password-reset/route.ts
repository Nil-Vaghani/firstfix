"use strict";

import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, validatePasswordStrength, isPasswordBreached, MAX_PASSWORD_LENGTH } from "@/lib/password";
import { sendPasswordResetEmail } from "@/lib/email";
import { setCsrfCookie } from "@/lib/csrf";
import { logAnonymousAudit } from "@/lib/audit";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const requestResetSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email is required").max(254, "Email is required"),
});

const confirmResetSchema = z.object({
  token: z.string().min(1, "Token and password are required").max(256),
  password: z.string().min(1, "Token and password are required").max(MAX_PASSWORD_LENGTH),
});

export async function POST(request: NextRequest) {
  // NOTE: no CSRF token required here — this endpoint is anonymous (no
  // ambient cookie authority) and returns a normalized message. Abuse
  // protection comes from fail-closed IP rate limiting (10/min).
  return withRateLimit("password-reset", async (innerRequest: NextRequest) => {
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

      const parsed = requestResetSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ message: "Email is required" }, { status: 400 });
      }

      const { email } = parsed.data;
      const user = await prisma.user.findUnique({ where: { email } });

      if (!user) {
        // Always return the same message regardless of whether email exists,
        // to avoid leaking whether an email address is registered
        return NextResponse.json(
          { message: "If the email exists, a reset link has been sent" },
          { status: 200 }
        );
      }

      const resetToken = crypto.randomUUID();
      const tokenHash = hashResetToken(resetToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      // Invalidate any previous reset tokens for this account and store only the SHA-256 hash.
      await prisma.$transaction([
        prisma.verificationToken.deleteMany({ where: { identifier: email } }),
        prisma.verificationToken.create({
          data: {
            identifier: email,
            token: tokenHash,
            expires: expiresAt,
          },
        }),
      ]);

      try {
        await sendPasswordResetEmail(user.email, resetToken, user.name || undefined);
      } catch (emailError) {
        logger.error("password_reset.email_failed", { error: emailError });
      }

      // Security-event audit for the known-account path only (unknown emails
      // cannot be org-scoped and stay unaudited — also enumeration-safe).
      // Best-effort: never changes the normalized response.
      await logAnonymousAudit({
        organizationId: user.organizationId,
        userId: user.id,
        action: "PASSWORD_RESET_REQUEST",
        entity: "User",
        entityId: user.id,
        requestHeaders: innerRequest.headers,
      });

      // Same normalized message as the unknown-email path: the response must
      // not reveal whether the account exists.
      return NextResponse.json(
        { message: "If the email exists, a reset link has been sent" },
        { status: 200 }
      );
    } catch (error) {
      logger.error("password_reset.request_failed", { error });
      return NextResponse.json({ message: "Failed to process request" }, { status: 500 });
    }
  }, { limit: 10, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function PUT(request: NextRequest) {
  // NOTE: no CSRF token required — authority comes from the emailed reset
  // token in the body, not cookies. Fail-closed rate limiting (10/min).
  return withRateLimit("password-reset", async (innerRequest: NextRequest) => {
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

      const parsed = confirmResetSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ message: "Token and password are required" }, { status: 400 });
      }

      const { token, password } = parsed.data;

      const passwordValidation = validatePasswordStrength(password);
      if (!passwordValidation.valid) {
        return NextResponse.json({ message: passwordValidation.errors.join(". ") }, { status: 400 });
      }

      if (await isPasswordBreached(password)) {
        return NextResponse.json(
          { message: "This password has appeared in a known data breach. Please choose a different password." },
          { status: 400 },
        );
      }

      const tokenHash = hashResetToken(token);
      const verificationToken = await prisma.verificationToken.findUnique({
        where: { token: tokenHash },
      });

      if (!verificationToken || verificationToken.expires < new Date()) {
        return problemResponse({
          status: 400,
          detail: "Invalid reset token",
          instance: "/api/password-reset",
        });
      }

      const user = await prisma.user.findUnique({
        where: { email: verificationToken.identifier },
      });

      if (!user) {
        return NextResponse.json({ message: "Invalid reset token" }, { status: 400 });
      }

      const passwordHash = await hashPassword(password);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: {
            passwordHash,
            failedLoginAttempts: 0,
            lockedUntil: null,
            tokenVersion: { increment: 1 },
          },
        }),
        prisma.verificationToken.delete({ where: { token: tokenHash } }),
        prisma.session.deleteMany({ where: { userId: user.id } }),
      ]);

      // Security-event audit (best-effort, never fails the reset; the used
      // token itself is never recorded — ids only).
      await logAnonymousAudit({
        organizationId: user.organizationId,
        userId: user.id,
        action: "PASSWORD_RESET_CONFIRM",
        entity: "User",
        entityId: user.id,
        requestHeaders: innerRequest.headers,
      });

      return NextResponse.json({ message: "Password reset successfully" }, { status: 200 });
    } catch (error) {
      logger.error("password_reset.confirm_failed", { error });
      return NextResponse.json({ message: "Password reset failed" }, { status: 500 });
    }
  }, { limit: 10, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET() {
  // Bootstrap the CSRF double-submit cookie (used by photo mutations).
  const response = new NextResponse(null, { status: 200 });
  setCsrfCookie(response);
  return response;
}
