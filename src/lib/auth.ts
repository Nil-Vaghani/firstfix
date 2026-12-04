import { cookies } from "next/headers";
import { prisma } from "./db";
import { verifyPassword, hashPassword, MAX_PASSWORD_LENGTH } from "./password";
import { ForbiddenError, UnauthorizedError } from "./errors";

export type UserRole = "SUPER_ADMIN" | "ORG_ADMIN" | "OPS" | "INSTALLER" | "SUBCONTRACTOR_MANAGER" | "VIEWER";

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  organizationId: string;
  organizationSlug: string;
}

export interface AuthSession {
  user: SessionUser;
  expiresAt: Date;
}

const SESSION_COOKIE_NAME = "firstfix_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const SESSION_MAX_AGE_REMEMBER = 60 * 60 * 24 * 365; // 1 year

// Well-formed bcrypt hash of a random password that can never match a real
// login. Used only to equalize timing for unknown accounts (see
// validateCredentials). Not a credential.
const DUMMY_PASSWORD_HASH = "$2b$12$xisWERfUtfEhIgXV9I5YlOCtxU5JDFosebNNg1Zqm8w1hXPwSaqBu";

async function getSessionCookie(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
}

export async function getSession(): Promise<AuthSession | null> {
  const sessionToken = await getSessionCookie();
  if (!sessionToken) return null;

  const session = await prisma.session.findUnique({
    where: { sessionToken },
    include: {
      user: {
        include: {
          organization: { select: { id: true, slug: true } },
        },
      },
    },
  });

  if (!session) return null;
  if (session.expires < new Date()) {
    await prisma.session.delete({ where: { id: session.id } });
    return null;
  }
  if (session.user.status !== "ACTIVE") return null;

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role as UserRole,
      organizationId: session.user.organizationId,
      organizationSlug: session.user.organization.slug,
    },
    expiresAt: session.expires,
  };
}

export async function requireAuth(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    throw new UnauthorizedError("You must be logged in");
  }
  return session;
}

export async function requireRole(...allowedRoles: UserRole[]): Promise<AuthSession> {
  const session = await requireAuth();
  if (!allowedRoles.includes(session.user.role)) {
    throw new ForbiddenError("Insufficient permissions");
  }
  return session;
}

export async function requireOrgAdminOrSuper(): Promise<AuthSession> {
  return requireRole("ORG_ADMIN", "SUPER_ADMIN");
}

export async function requireOpsOrAdmin(): Promise<AuthSession> {
  return requireRole("OPS", "ORG_ADMIN", "SUPER_ADMIN");
}

export async function requireInstallerOrAbove(): Promise<AuthSession> {
  return requireRole("INSTALLER", "OPS", "ORG_ADMIN", "SUPER_ADMIN", "SUBCONTRACTOR_MANAGER");
}

export async function createSession(userId: string, rememberMe = false): Promise<string> {
  const sessionToken = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + (rememberMe ? SESSION_MAX_AGE_REMEMBER : SESSION_MAX_AGE) * 1000);

  await prisma.session.create({
    data: {
      sessionToken,
      userId,
      expires: expiresAt,
    },
  });

  return sessionToken;
}

export async function deleteSession(sessionToken: string): Promise<void> {
  await prisma.session.deleteMany({ where: { sessionToken } });
}

export async function deleteAllUserSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}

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
  const isDemoMode =
    process.env.VERCEL_ENV !== "production" &&
    (process.env.DEMO_MODE === "true" ||
      process.env.NEXT_PUBLIC_DEMO_MODE === "true");
  if (
    isDemoMode &&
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
  };
}

async function handleFailedLogin(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  const attempts = user.failedLoginAttempts + 1;
  const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null; // 15 min lockout

  await prisma.user.update({
    where: { id: userId },
    data: {
      failedLoginAttempts: attempts,
      lockedUntil,
    },
  });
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

export async function registerUser(data: {
  email: string;
  password: string;
  name?: string;
  organizationName: string;
  organizationSlug: string;
  // Self-service signup always creates a brand-new organization, so the only
  // grantable role is that organization's admin. The parameter is kept for
  // explicitness but typed so no caller — and no client input — can escalate
  // to any other role (e.g. SUPER_ADMIN) through this path.
  role?: "ORG_ADMIN";
}): Promise<SessionUser> {
  const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
  if (existingUser) {
    throw new Error("Email already registered");
  }

  const existingOrg = await prisma.organization.findUnique({ where: { slug: data.organizationSlug } });
  if (existingOrg) {
    throw new Error("Organization slug already taken");
  }

  const passwordHash = await hashPassword(data.password);

  const organization = await prisma.organization.create({
    data: {
      name: data.organizationName,
      slug: data.organizationSlug,
    },
  });

  const user = await prisma.user.create({
    data: {
      email: data.email,
      passwordHash,
      name: data.name,
      role: data.role || "ORG_ADMIN",
      organizationId: organization.id,
      status: "ACTIVE",
      emailVerified: new Date(),
    },
    include: { organization: { select: { id: true, slug: true } } },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    organizationId: user.organizationId,
    organizationSlug: user.organization.slug,
  };
}

export async function setSessionCookie(sessionToken: string, rememberMe = false): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    maxAge: rememberMe ? SESSION_MAX_AGE_REMEMBER : SESSION_MAX_AGE,
    path: "/",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function getSessionCookieOptions(rememberMe = false) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Consistent with setSessionCookie: Strict for this first-party,
    // non-OAuth session cookie (the Auth.js session cookie intentionally
    // stays Lax — see auth-config.ts — so the two policies are documented
    // per cookie instead of drifting silently).
    sameSite: "strict" as const,
    maxAge: rememberMe ? SESSION_MAX_AGE_REMEMBER : SESSION_MAX_AGE,
    path: "/",
  };
}