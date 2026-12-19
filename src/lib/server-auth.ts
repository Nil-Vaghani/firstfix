import { cache } from "react";
import { auth } from "@/lib/auth-config";
import { prisma } from "./db";
import { redirect } from "next/navigation";
import { UnauthorizedError, ForbiddenError } from "./errors";
import { INSTALLER_OR_ABOVE_ROLES, hasInstallerOrAboveRole } from "./enums";

export { INSTALLER_OR_ABOVE_ROLES, hasInstallerOrAboveRole };

export interface ServerSessionUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  organizationId: string;
  organizationSlug: string;
}

export interface ServerSession {
  user: ServerSessionUser;
  expires: string;
}

export const getServerSession = cache(async (): Promise<ServerSession | null> => {
  const session = await auth();
  if (!session?.user) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { organization: { select: { id: true, slug: true } } },
  });

  if (!user || user.status !== "ACTIVE") return null;

  const sessionTokenVersion =
    typeof (session.user as { tokenVersion?: unknown }).tokenVersion === "number"
      ? (session.user as { tokenVersion: number }).tokenVersion
      : null;
  if (sessionTokenVersion !== null && sessionTokenVersion !== user.tokenVersion) {
    return null;
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId,
      organizationSlug: user.organization.slug,
    },
    expires: session.expires,
  };
});

export async function requireServerAuth(): Promise<ServerSession> {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireServerRole(...allowedRoles: string[]): Promise<ServerSession> {
  const session = await requireServerAuth();
  if (!allowedRoles.includes(session.user.role)) {
    // For page-level guards, redirect to login rather than throwing ForbiddenError.
    // Throwing causes Next.js SSR to crash into the React error boundary which
    // shows a raw error overlay instead of a clean redirect.
    redirect("/login?reason=insufficient_permissions");
  }
  return session;
}

export async function requireServerOpsOrAdmin(): Promise<ServerSession> {
  return requireServerRole("OPS", "ORG_ADMIN", "SUPER_ADMIN");
}

export async function requireServerInstallerOrAbove(): Promise<ServerSession> {
  return requireServerRole(...INSTALLER_OR_ABOVE_ROLES);
}

/**
 * Action-safe Auth.js session helpers for cookie-authenticated server
 * actions (e.g. job mutations in `src/app/actions.ts`) and audit logging.
 *
 * Unlike `requireServerAuth`/`requireServerRole` (which `redirect("/login")`
 * for page renders), these throw `UnauthorizedError` so server actions can
 * return their documented `{ success: false, error, message }` shape instead
 * of triggering a `NEXT_REDIRECT`. The authenticated actor, role and
 * organization always come from the verified Auth.js JWT session
 * (re-validated against the DB in `getServerSession`) — never from
 * client-supplied IDs.
 */
export async function requireActionAuth(): Promise<ServerSession> {
  const session = await getServerSession();
  if (!session) {
    throw new UnauthorizedError("Unauthorized");
  }
  return session;
}

export async function requireActionRole(...allowedRoles: string[]): Promise<ServerSession> {
  const session = await requireActionAuth();
  if (!allowedRoles.includes(session.user.role)) {
    throw new ForbiddenError("Insufficient permissions");
  }
  return session;
}

export async function requireActionOpsOrAdmin(): Promise<ServerSession> {
  return requireActionRole("OPS", "ORG_ADMIN", "SUPER_ADMIN");
}

export async function requireActionInstallerOrAbove(): Promise<ServerSession> {
  return requireActionRole("INSTALLER", "OPS", "ORG_ADMIN", "SUPER_ADMIN", "SUBCONTRACTOR_MANAGER");
}

export async function getServerOrgId(): Promise<string> {
  const session = await getServerSession();
  if (!session) {
    throw new UnauthorizedError("Unauthorized");
  }
  return session.user.organizationId;
}

export async function getServerUserId(): Promise<string> {
  const session = await getServerSession();
  if (!session) {
    throw new UnauthorizedError("Unauthorized");
  }
  return session.user.id;
}