"use strict";

import { Prisma } from "@prisma/client";
import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, validatePasswordStrength, isPasswordBreached, MAX_PASSWORD_LENGTH } from "@/lib/password";
import { setCsrfCookie } from "@/lib/csrf";
import { logAnonymousAudit } from "@/lib/audit";
import { withRateLimit } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { sendVerificationEmail } from "@/lib/email";
import {
  isEmailVerificationRequired,
  isPublicRegistrationAllowed,
  isPublicRegistrationUnconditionallyOpen,
} from "@/lib/env";

const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Missing required fields")
    .max(254, "Invalid email address")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"),
  password: z.string().min(1, "Missing required fields").max(MAX_PASSWORD_LENGTH),
  name: z
    .string()
    .optional()
    .transform((v) => (typeof v === "string" ? v.trim().slice(0, 120) : undefined)),
  organizationName: z
    .string()
    .trim()
    .min(1, "Missing required fields")
    .max(120, "Organization name too long"),
  organizationSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Missing required fields")
    .min(2, "Invalid organization slug")
    .max(64, "Invalid organization slug")
    .regex(/^[a-z0-9-]+$/, "Invalid organization slug"),
});

export async function POST(request: NextRequest) {
  // NOTE: no CSRF token required — account creation is anonymous (no ambient
  // cookie authority to abuse). Abuse protection is fail-closed IP rate
  // limiting (10/min).
  return withRateLimit("register", async (innerRequest: NextRequest) => {
    try {
      const unconditionallyOpen = isPublicRegistrationUnconditionallyOpen();
      if (!unconditionallyOpen) {
        const orgCount = await prisma.organization.count();
        if (!isPublicRegistrationAllowed(orgCount)) {
          return problemResponse({
            status: 403,
            detail: "Public registration is disabled",
            instance: "/api/register",
          });
        }
      }

      let body: unknown;
      try {
        body = await innerRequest.json();
      } catch {
        return NextResponse.json({ message: "Invalid JSON payload" }, { status: 400 });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ message: "Invalid request payload" }, { status: 400 });
      }

      const raw = body as Record<string, unknown>;
      if (
        typeof raw.email !== "string" ||
        typeof raw.password !== "string" ||
        typeof raw.organizationName !== "string" ||
        typeof raw.organizationSlug !== "string"
      ) {
        return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
      }

      const parsed = registerSchema.safeParse(raw);
      if (!parsed.success) {
        const message = parsed.error.issues[0]?.message || "Invalid request payload";
        return problemResponse({
          status: 422,
          detail: message,
          instance: "/api/register",
          errors: parsed.error.issues.map((i) => ({
            field: i.path.join(".") || undefined,
            message: i.message,
          })),
        });
      }

      const { email, password, name, organizationName, organizationSlug } = parsed.data;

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

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return NextResponse.json({ message: "Email already registered" }, { status: 409 });
      }

      const existingOrg = await prisma.organization.findUnique({ where: { slug: organizationSlug } });
      if (existingOrg) {
        return NextResponse.json({ message: "Organization slug already taken" }, { status: 409 });
      }

      const passwordHash = await hashPassword(password);
      const requireVerification = isEmailVerificationRequired();
      const rawVerifyToken = requireVerification ? crypto.randomUUID() : null;
      const verifyTokenHash = rawVerifyToken
        ? createHash("sha256").update(rawVerifyToken).digest("hex")
        : null;

      try {
        const { organization, user } = await prisma.$transaction(async (tx) => {
          if (!unconditionallyOpen) {
            const currentOrgCount = await tx.organization.count();
            if (!isPublicRegistrationAllowed(currentOrgCount)) {
              throw new Error("REGISTRATION_DISABLED");
            }
          }

          const org = await tx.organization.create({
            data: {
              name: organizationName,
              slug: organizationSlug,
            },
          });

          const usr = await tx.user.create({
            data: {
              email,
              passwordHash,
              name,
              role: "ORG_ADMIN",
              organizationId: org.id,
              status: requireVerification ? "PENDING_VERIFICATION" : "ACTIVE",
              emailVerified: requireVerification ? null : new Date(),
            },
          });

          if (verifyTokenHash) {
            await tx.verificationToken.deleteMany({
              where: { identifier: `verify:${email}` },
            });
            await tx.verificationToken.create({
              data: {
                identifier: `verify:${email}`,
                token: verifyTokenHash,
                expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
              },
            });
          }

          return { organization: org, user: usr };
        },
        !unconditionallyOpen
          ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
          : undefined,
        );

        if (rawVerifyToken) {
          try {
            await sendVerificationEmail(user.email, rawVerifyToken, name);
          } catch (emailError) {
            logger.error("register.verification_email_failed", { error: emailError });
          }
        }

        // Security-event audit (best-effort, never fails signup; ids only —
        // no emails, passwords or secrets). Scoped to the created org/user.
        await logAnonymousAudit({
          organizationId: organization.id,
          userId: user.id,
          action: "REGISTER",
          entity: "User",
          entityId: user.id,
          requestHeaders: innerRequest.headers,
        });

        return NextResponse.json(
          {
            message: requireVerification
              ? "Account created. Please check your email to verify your address."
              : "Account created successfully",
            requiresVerification: requireVerification,
            user: { id: user.id, email: user.email },
          },
          { status: 201 }
        );
      } catch (createError: unknown) {
        if (createError instanceof Error && createError.message === "REGISTRATION_DISABLED") {
          return NextResponse.json({ message: "Public registration is disabled" }, { status: 403 });
        }
        // Handle database-level unique constraint / serialization conflict (race condition)
        if (
          typeof createError === "object" &&
          createError !== null &&
          "code" in createError
        ) {
          const code = (createError as { code?: unknown }).code;
          if (code === "P2034" && !unconditionallyOpen) {
            return NextResponse.json({ message: "Public registration is disabled" }, { status: 403 });
          }
          if (code === "P2003" || code === "P2002" || code === "P2034") {
            // P2002 = Unique constraint failed (email or organization slug already registered)
            return NextResponse.json({ message: "Email or organization slug already registered" }, { status: 409 });
          }
        }
        // Re-throw unexpected errors
        throw createError;
      }
    } catch (error) {
      logger.error("register.failed", { error });
      return problemResponse({
        status: 500,
        detail: "Registration failed",
        instance: "/api/register",
      });
    }
  }, { limit: 10, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET() {
  // Bootstrap the CSRF double-submit cookie (used by photo mutations).
  const response = new NextResponse(null, { status: 200 });
  setCsrfCookie(response);
  return response;
}
