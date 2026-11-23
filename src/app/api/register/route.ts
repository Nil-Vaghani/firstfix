"use strict";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { validatePasswordStrength } from "@/lib/password";
import { setCsrfCookie } from "@/lib/csrf";
import { logAnonymousAudit } from "@/lib/audit";
import { withRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  // NOTE: no CSRF token required — account creation is anonymous (no ambient
  // cookie authority to abuse). Abuse protection is fail-closed IP rate
  // limiting (60/min).
  return withRateLimit("register", async (innerRequest: NextRequest) => {
    try {
      const body = await innerRequest.json();
      const { email, password, name, organizationName, organizationSlug } = body;

      if (!email || !password || !organizationName || !organizationSlug) {
        return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return NextResponse.json({ message: "Invalid email address" }, { status: 400 });
      }

      const slugRegex = /^[a-z0-9-]+$/;
      if (!slugRegex.test(organizationSlug) || organizationSlug.length < 2) {
        return NextResponse.json({ message: "Invalid organization slug" }, { status: 400 });
      }

      const passwordValidation = validatePasswordStrength(password);
      if (!passwordValidation.valid) {
        return NextResponse.json({ message: passwordValidation.errors.join(". ") }, { status: 400 });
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

      try {
        const { organization, user } = await prisma.$transaction(async (tx) => {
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
              status: "ACTIVE",
              emailVerified: new Date(),
            },
          });

          return { organization: org, user: usr };
        });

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
          { message: "Account created successfully", user: { id: user.id, email: user.email } },
          { status: 201 }
        );
      } catch (createError: unknown) {
        // Handle database-level unique constraint violation (race condition)
        if (
          typeof createError === "object" &&
          createError !== null &&
          "code" in createError &&
          ((createError as { code?: unknown }).code === "P2003" ||
            (createError as { code?: unknown }).code === "P2002")
        ) {
          // P2002 = Unique constraint failed (email or organization slug already registered)
          return NextResponse.json({ message: "Email or organization slug already registered" }, { status: 409 });
        }
        // Re-throw unexpected errors
        throw createError;
      }
    } catch (error) {
      console.error("[Register] Error:", error);
      return NextResponse.json({ message: "Registration failed" }, { status: 500 });
    }
  }, { limit: 60, failClosed: true })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET() {
  // Bootstrap the CSRF double-submit cookie (used by photo mutations).
  const response = new NextResponse(null, { status: 200 });
  setCsrfCookie(response);
  return response;
}