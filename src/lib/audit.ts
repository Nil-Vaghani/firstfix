import { prisma } from "./db";
import { getSession } from "./auth";
import { Prisma } from "@prisma/client";

export interface AuditLogData {
  action: string;
  entity: string;
  entityId?: string;
  metadata?: Prisma.JsonValue;
}

export async function logAudit(data: AuditLogData): Promise<void> {
  try {
    const session = await getSession();
    if (!session) return;

    await prisma.auditLog.create({
      data: {
        organizationId: session.user.organizationId,
        userId: session.user.id,
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        metadata: data.metadata ?? {},
      },
    });
  } catch (error) {
    console.error("[Audit] Failed to log audit event:", error);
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