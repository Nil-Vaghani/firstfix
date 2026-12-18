import { cookies } from "next/headers";
import { prisma } from "./db";
import { verifyPassword, MAX_PASSWORD_LENGTH } from "./password";
import { isDemoMode } from "./demo-seed";

export type UserRole = "SUPER_ADMIN" | "ORG_ADMIN" | "OPS" | "INSTALLER" | "SUBCONTRACTOR_MANAGER" | "VIEWER";

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  organizationId: string;
  organizationSlug: string;
  tokenVersion?: number;
}

const LEGACY_SESSION_COOKIE_NAME = "firstfix_session";

// Well-formed bcrypt hash of a random password that can never match a real
// login. Used only to equalize timing for unknown accounts (see
// validateCredentials). Not a credential.
const DUMMY_PASSWORD_HASH = "$2b$12$xisWERfUtfEhIgXV9I5YlOCtxU5JDFosebNNg1Zqm8w1hXPwSaqBu";

export async function validateCredentials(rawEmail: string, password: string): Promise<SessionUser | null> {
  if (
    typeof rawEmail !== "string" ||
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return null;
  }

  const email = rawEmail.trim().toLowerCase();
  if (!email || email.length > 254) {
    return null;
  }

  let user = await prisma.user.findUnique({
    where: { email },
    include: { organization: { select: { id: true, slug: true } } },
  });

  // Auto-seed demo accounts if unseeded in live database and demo mode is enabled
  if (
    isDemoMode() &&
    !user &&
    Boolean(process.env.DEMO_DOMAIN && email.endsWith(`@${process.env.DEMO_DOMAIN}`))
  ) {
    const { ensureDemoSeed } = await import("./demo-seed");
    await ensureDemoSeed();
    user = await prisma.user.findUnique({
      where: { email },
      include: { organization: { select: { id: true, slug: true } } },
    });
  }

  // Timing-oracle hardening: run a dummy bcrypt comparison when there is no
  // user (or no password hash, or inactive account) so non-eligible accounts
  // cost ~the same as a real password check. All failures return null uniformly.
  if (!user || !user.passwordHash || user.status !== "ACTIVE") {
    await verifyPassword(password, DUMMY_PASSWORD_HASH);
    return null;
  }

  // Account lockout: a lockout set by repeated failures stays enforced until
  // it expires, even with the correct password. Attempts during an active
  // lockout cost the same uniform bcrypt comparison (no timing oracle, no
  // lockout-state leak) but neither extend the lockout nor reset counters —
  // so attackers cannot lock accounts permanently, and recovery is automatic
  // once attempts stop. Failures after expiry re-lock via handleFailedLogin.
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await verifyPassword(password, user.passwordHash);
    return null;
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    await handleFailedLogin(user.id);
    return null;
  }

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await resetFailedLoginAttempts(user.id);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    organizationId: user.organizationId,
    organizationSlug: user.organization.slug,
    tokenVersion: user.tokenVersion,
  };
}

async function handleFailedLogin(userId: string): Promise<void> {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { failedLoginAttempts: { increment: 1 } },
    select: { failedLoginAttempts: true },
  });

  if (updated.failedLoginAttempts >= 5) {
    await prisma.user.update({
      where: { id: userId },
      data: { lockedUntil: new Date(Date.now() + 15 * 60 * 1000) },
    });
  }
}

async function resetFailedLoginAttempts(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
    },
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(LEGACY_SESSION_COOKIE_NAME);
}
