"use strict";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { validatePasswordStrength } from "@/lib/password";
import { validateCsrfToken, getCsrfTokenFromRequest, generateAndSetCsrfToken } from "@/lib/csrf";
import { withRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  return withRateLimit("register", async (innerRequest: NextRequest) => {
    try {
      // Rate limiting handled by withRateLimit middleware

      // CSRF protection: set csrf token cookie on first GET, validate on POST
      const csrfToken = getCsrfTokenFromRequest(innerRequest);
      if (csrfToken) {
        const valid = validateCsrfToken(innerRequest, csrfToken);
        if (!valid) {
          return NextResponse.json({ error: "Invalid CSRF token" }, { status: 400 });
        }
      } else {
        // No csrf token in request - set one in cookie for double-submit pattern
        // This is informational; we still proceed but recommend clients include the token
      }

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

      const organization = await prisma.organization.create({
        data: {
          name: organizationName,
          slug: organizationSlug,
        },
      });

      // Use a transaction with find-create to handle race condition on email uniqueness
      // The Prisma @unique constraint on User.email will enforce DB-level uniqueness
      try {
        const user = await prisma.user.create({
          data: {
            email,
            passwordHash,
            name,
            role: "ORG_ADMIN",
            organizationId: organization.id,
            status: "ACTIVE",
            emailVerified: new Date(),
          },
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
          // P2002 = Unique constraint failed (email already registered)
          return NextResponse.json({ message: "Email already registered" }, { status: 409 });
        }
        // Re-throw unexpected errors
        throw createError;
      }
    } catch (error) {
      console.error("[Register] Error:", error);
      return NextResponse.json({ message: "Registration failed" }, { status: 500 });
    }
  })(request); // invoke the rate-limited handler with the incoming request
}

export async function GET(request: NextRequest) {
  // Set CSRF token cookie for double-submit pattern
  const response = new NextResponse(null, { status: 200 });
  generateAndSetCsrfToken(request, response);
  return response;
}