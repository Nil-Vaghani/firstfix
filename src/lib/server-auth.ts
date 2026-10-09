import { auth } from "@/lib/auth-config";
import { prisma } from "./db";
import { redirect } from "next/navigation";
import { UnauthorizedError, ForbiddenError } from "./errors";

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

export async function getServerSession(): Promise<ServerSession | null> {
  const session = await auth();
  if (!session?.user) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { organization: { select: { id: true, slug: true } } },
  });

  if (!user || user.status !== "ACTIVE") return null;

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
}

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
    throw new ForbiddenError("Insufficient permissions");
  }
  return session;
}

export async function requireServerOpsOrAdmin(): Promise<ServerSession> {
  return requireServerRole("OPS", "ORG_ADMIN", "SUPER_ADMIN");
}

export async function requireServerInstallerOrAbove(): Promise<ServerSession> {
  return requireServerRole("INSTALLER", "OPS", "ORG_ADMIN", "SUPER_ADMIN", "SUBCONTRACTOR_MANAGER");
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