import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { validatePasswordStrength } from "@/lib/password";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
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
  } catch (error) {
    console.error("[Register] Error:", error);
    return NextResponse.json({ message: "Registration failed" }, { status: 500 });
  }
}