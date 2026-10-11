import { prisma } from "./db";
import { getServerSession } from "./server-auth";
import { getClientIpFromHeaders } from "./rate-limit";
import { reportError } from "./monitoring";
import { Prisma } from "@prisma/client";

export interface AuditLogData {
  action: string;
  entity: string;
  entityId?: string;
  metadata?: Prisma.JsonValue;
}

export interface AuditRequestContext {
  ipAddress?: string;
  userAgent?: string;
  requestId: string;
}

const USER_AGENT_MAX_LENGTH = 200;
const REQUEST_ID_MAX_LENGTH = 64;

/**
 * Build the request context recorded on audit rows from request headers.
 *
 * - IP uses the trusted-proxy-aware resolver (edge-set `x-real-ip` first;
 *   arbitrary forwarding headers are never trusted — see rate-limit.ts).
 *   The shared "unknown" bucket is omitted rather than recorded.
 * - User-Agent is truncated; it is operational metadata, not content.
 * - Correlation ID honors an incoming `x-request-id` only when it matches
 *   a safe token shape, otherwise a fresh random id is minted. Either way
 *   the value carries no secrets.
 */
export function getAuditRequestContext(headers: Headers): AuditRequestContext {
  const ip = getClientIpFromHeaders(headers);
  const userAgent = (headers.get("user-agent") ?? "").trim().slice(0, USER_AGENT_MAX_LENGTH);
  const incoming = (headers.get("x-request-id") ?? "").trim();
  const requestId =
    /^[A-Za-z0-9_-]{1,64}$/.test(incoming) && incoming.length <= REQUEST_ID_MAX_LENGTH
      ? incoming
      : crypto.randomUUID();
  return {
    ...(ip !== "unknown" ? { ipAddress: ip } : {}),
    ...(userAgent ? { userAgent } : {}),
    requestId,
  };
}

/** Best-effort headers for the current request scope (none outside one). */
async function currentRequestHeaders(): Promise<Headers | null> {
  try {
    const { headers } = await import("next/headers");
    return await headers();
  } catch {
    return null;
  }
}

/**
 * Minimized summary of a check-update patch for audit rows. Field names and
 * value sizes are operational evidence; content values — especially photo
 * bytes (photoData, up to ~500KB base64) — must never be written to audit
 * history.
 */
export function summarizeCheckPatchForAudit(patch: {
  done?: boolean;
  valueText?: string | null;
  photoData?: string | null;
  photoId?: string | null;
}): Prisma.JsonValue {
  return {
    fields: Object.keys(patch),
    valueTextLength: patch.valueText?.length ?? null,
    photoId: patch.photoId ?? null,
  };
}

export async function logAudit(data: AuditLogData, requestHeaders?: Headers): Promise<void> {
  try {
    const session = await getServerSession();
    if (!session) return;

    const headers = requestHeaders ?? (await currentRequestHeaders());
    const context = headers ? getAuditRequestContext(headers) : null;
    const baseMetadata =
      data.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
        ? (data.metadata as Record<string, Prisma.JsonValue>)
        : ({} as Record<string, Prisma.JsonValue>);
    const metadata: Prisma.JsonValue = context
      ? { ...baseMetadata, requestId: context.requestId }
      : baseMetadata;

    await prisma.auditLog.create({
      data: {
        organizationId: session.user.organizationId,
        userId: session.user.id,
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        metadata,
        ipAddress: context?.ipAddress,
        userAgent: context?.userAgent,
      },
    });
  } catch (error) {
    // Availability-first by design: audit rows are best-effort evidence, and
    // the security-sensitive operation has already committed (rolling it back
    // for a logging failure would be worse — and would break the idempotent
    // no-op paths that must not duplicate side effects). The failure is
    // surfaced through the monitoring hook instead of failing silently.
    reportError(error, { action: "logAudit", auditAction: data.action });
  }
}

/**
 * Audit rows for anonymous (pre-session) security events — registration and
 * password-reset request/confirmation. The organization scope comes from the
 * affected user record (never client input); unknown identities cannot be
 * scoped and are intentionally not recorded (also enumeration-safe). Never
 * throws: audit must not fail the underlying operation. No emails, tokens,
 * passwords or secrets in metadata — ids only.
 */
export async function logAnonymousAudit(data: {
  organizationId: string;
  userId?: string;
  action: string;
  entity: string;
  entityId?: string;
  metadata?: Prisma.JsonValue;
  requestHeaders?: Headers;
}): Promise<void> {
  try {
    const context = data.requestHeaders ? getAuditRequestContext(data.requestHeaders) : null;
    const baseMetadata =
      data.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
        ? (data.metadata as Record<string, Prisma.JsonValue>)
        : ({} as Record<string, Prisma.JsonValue>);
    const metadata: Prisma.JsonValue = context
      ? { ...baseMetadata, requestId: context.requestId }
      : baseMetadata;
    await prisma.auditLog.create({
      data: {
        organizationId: data.organizationId,
        userId: data.userId,
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        metadata,
        ipAddress: context?.ipAddress,
        userAgent: context?.userAgent,
      },
    });
  } catch (error) {
    reportError(error, { action: "logAnonymousAudit", auditAction: data.action });
  }
}

export async function getAuditLogs(filters: {
  organizationId: string;
  entity?: string;
  entityId?: string;
  userId?: string;
  action?: string;
  fromDate?: Date;
  toDate?: Date;
  limit?: number;
  offset?: number;
}) {
  const where: Prisma.AuditLogWhereInput = {
    organizationId: filters.organizationId,
  };

  if (filters.entity) where.entity = filters.entity;
  if (filters.entityId) where.entityId = filters.entityId;
  if (filters.userId) where.userId = filters.userId;
  if (filters.action) where.action = filters.action;
  if (filters.fromDate || filters.toDate) {
    where.createdAt = {};
    if (filters.fromDate) where.createdAt.gte = filters.fromDate;
    if (filters.toDate) where.createdAt.lte = filters.toDate;
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: filters.limit || 50,
      skip: filters.offset || 0,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { logs, total };
}