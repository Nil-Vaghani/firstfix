"use strict";

import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { sendVerificationEmail } from "@/lib/email";
import { withRateLimit } from "@/lib/rate-limit";
import { logAnonymousAudit } from "@/lib/audit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email is required").max(254),
});

const NORMALIZED_OK = {
  message: "If an unverified account exists for this email, a verification link has been sent.",
};

export async function POST(request: NextRequest) {
  return withRateLimit("verify-email-resend", async (innerRequest: NextRequest) => {
    try {
      let body: unknown;
      try {
        body = await innerRequest.json();
      } catch {
        return problemResponse({ status: 400, detail: "Invalid JSON payload", instance: "/api/verify-email/resend" });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return problemResponse({ status: 400, detail: "Invalid request payload", instance: "/api/verify-email/resend" });
      }

      const parsed = resendSchema.safeParse(body);
      if (!parsed.success) {
        return problemResponse({ status: 400, detail: "Email is required", instance: "/api/verify-email/resend" });
      }

      const { email } = parsed.data;
      const user = await prisma.user.findUnique({ where: { email } });

      if (!user || user.status !== "PENDING_VERIFICATION") {
        return NextResponse.json(NORMALIZED_OK, { status: 200 });
      }

      const rawToken = crypto.randomUUID();
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await prisma.$transaction([
        prisma.verificationToken.deleteMany({ where: { identifier: `verify:${email}` } }),
        prisma.verificationToken.create({
          data: {
            identifier: `verify:${email}`,
            token: tokenHash,
            expires: expiresAt,
          },
        }),
      ]);

      try {
        await sendVerificationEmail(user.email, rawToken, user.name || undefined);
      } catch (emailError) {
        logger.error("verify_email.resend_email_failed", { error: emailError });
      }

      await logAnonymousAudit({
        organizationId: user.organizationId,
        userId: user.id,
        action: "EMAIL_VERIFY_RESEND",
        entity: "User",
        entityId: user.id,
        requestHeaders: innerRequest.headers,
      });

      return NextResponse.json(NORMALIZED_OK, { status: 200 });
    } catch (error) {
      logger.error("verify_email.resend_failed", { error });
      return problemResponse({ status: 500, detail: "Failed to process request", instance: "/api/verify-email/resend" });
    }
  }, { limit: 5, failClosed: true })(request);
}
