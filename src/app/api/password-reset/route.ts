"use strict";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { validatePasswordStrength } from "@/lib/password";
import { sendPasswordResetEmail } from "@/lib/email";
import { setCsrfCookie } from "@/lib/csrf";
import { logAnonymousAudit } from "@/lib/audit";
import { withRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  // NOTE: no CSRF token required here — this endpoint is anonymous (no
  // ambient cookie authority) and returns a normalized message. Abuse
  // protection comes from fail-closed IP rate limiting (10/min).
  return withRateLimit("password-reset", async (innerRequest: NextRequest) => {
    try {
      const body = await innerRequest.json();
      const { email } = body;

      if (!email) {
        return NextResponse.json({ message: "Email is required" }, { status: 400 });
      }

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
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await prisma.verificationToken.create({
        data: {
          identifier: email,
          token: resetToken,
          expires: expiresAt,
        },
      });

      try {
        await sendPasswordResetEmail(user.email, resetToken, user.name || undefined);
      } catch (emailError) {
        console.error("[PasswordReset] Failed to send email:", emailError);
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
      console.error("[PasswordReset] Error:", error);
      return NextResponse.json({ message: "Failed to process request" }, { status: 500 });
    }
  }, { limit: 10, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function PUT(request: NextRequest) {
  // NOTE: no CSRF token required — authority comes from the emailed reset
  // token in the body, not cookies. Fail-closed rate limiting (10/min).
  return withRateLimit("password-reset", async (innerRequest: NextRequest) => {
    try {
      const body = await innerRequest.json();
      const { token, password } = body;

      if (!token || !password) {
        return NextResponse.json({ message: "Token and password are required" }, { status: 400 });
      }

      const passwordValidation = validatePasswordStrength(password);
      if (!passwordValidation.valid) {
        return NextResponse.json({ message: passwordValidation.errors.join(". ") }, { status: 400 });
      }

      const verificationToken = await prisma.verificationToken.findUnique({
        where: { token },
      });

      if (!verificationToken || verificationToken.expires < new Date()) {
        return NextResponse.json({ message: "Invalid reset token" }, { status: 400 });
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
          },
        }),
        prisma.verificationToken.delete({ where: { token } }),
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
      console.error("[PasswordReset] Error:", error);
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