/**
 * Phase 7.7 regression tests — audit request context and sensitive-data
 * minimization (mocked persistence/session, no database).
 *
 * - Request IP comes from the trusted-proxy-aware resolver (edge-set
 *   x-real-ip wins over spoofable forwarding headers); user-agent is
 *   truncated; correlation ids are sanitized-or-minted and carry no secrets.
 * - Audit rows for authenticated and anonymous events carry that context;
 *   failures surface through monitoring without throwing.
 * - Check-update audit metadata never contains photo bytes or content values.
 */
jest.mock("@/lib/db", () => ({
  prisma: {
    auditLog: { create: jest.fn() },
  },
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn(),
}));

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

import {
  getAuditRequestContext,
  logAnonymousAudit,
  logAudit,
  summarizeCheckPatchForAudit,
} from "./audit";
import { getServerSession } from "./server-auth";
import { reportError } from "./monitoring";
import { prisma } from "./db";

const mockGetServerSession = getServerSession as jest.Mock;
const mockReportError = reportError as jest.Mock;
const mockCreate = prisma.auditLog.create as unknown as jest.Mock;

const session = {
  user: {
    id: "user-1",
    email: "u@example.com",
    name: "U",
    role: "OPS",
    organizationId: "org-1",
    organizationSlug: "demo",
  },
  expires: new Date(Date.now() + 3600_000).toISOString(),
};

function headers(entries: Record<string, string>): Headers {
  return new Headers(entries);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetServerSession.mockResolvedValue(session);
  mockCreate.mockResolvedValue({ id: "audit-1" });
});

describe("getAuditRequestContext", () => {
  it("prefers the edge-set x-real-ip over spoofable forwarding headers", () => {
    const ctx = getAuditRequestContext(
      headers({ "x-real-ip": "10.0.0.1", "x-forwarded-for": "9.9.9.9" }),
    );
    expect(ctx.ipAddress).toBe("10.0.0.1");
  });

  it("falls back to the forwarding chain and omits the unknown bucket", () => {
    expect(getAuditRequestContext(headers({ "x-forwarded-for": "9.9.9.9" })).ipAddress).toBe("9.9.9.9");
    expect(getAuditRequestContext(headers({}))).not.toHaveProperty("ipAddress");
  });

  it("truncates user-agent and never copies authorization material", () => {
    const ctx = getAuditRequestContext(
      headers({ "user-agent": "a".repeat(500), authorization: "Bearer secret-token" }),
    );
    expect(ctx.userAgent).toHaveLength(200);
    expect(JSON.stringify(ctx)).not.toContain("secret-token");
  });

  it("honors safe incoming correlation ids and mints otherwise", () => {
    expect(getAuditRequestContext(headers({ "x-request-id": "req_abc-123" })).requestId).toBe("req_abc-123");
    const minted = getAuditRequestContext(headers({ "x-request-id": "../../etc/passwd" })).requestId;
    expect(minted).toMatch(/^[0-9a-f-]{36}$/);
    expect(getAuditRequestContext(headers({})).requestId).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("logAudit request context", () => {
  it("records ip, user-agent and correlation id alongside caller metadata", async () => {
    await logAudit(
      { action: "UPDATE_CHECK", entity: "CheckItem", entityId: "c1", metadata: { fields: ["done"] } },
      headers({ "x-real-ip": "10.0.0.1", "user-agent": "agent/1", "x-request-id": "req-1" }),
    );

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: "org-1",
        userId: "user-1",
        ipAddress: "10.0.0.1",
        userAgent: "agent/1",
        metadata: { fields: ["done"], requestId: "req-1" },
      }),
    });
  });

  it("still writes the row when no request scope is available", async () => {
    await logAudit({ action: "VERIFY_JOB", entity: "Job", entityId: "j1" });

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ organizationId: "org-1", userId: "user-1" }),
    });
  });

  it("surfaces audit failures through monitoring without throwing", async () => {
    mockCreate.mockRejectedValue(new Error("db down"));

    await expect(
      logAudit({ action: "VERIFY_JOB", entity: "Job", entityId: "j1" }, headers({})),
    ).resolves.toBeUndefined();
    expect(mockReportError).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ action: "logAudit" }));
  });
});

describe("logAnonymousAudit", () => {
  it("writes org-scoped rows with request context and ids only", async () => {
    await logAnonymousAudit({
      organizationId: "org-9",
      userId: "user-9",
      action: "REGISTER",
      entity: "User",
      entityId: "user-9",
      requestHeaders: headers({ "x-real-ip": "10.0.0.2", "x-request-id": "req-2" }),
    });

    const written = mockCreate.mock.calls[0][0].data;
    expect(written).toMatchObject({
      organizationId: "org-9",
      userId: "user-9",
      action: "REGISTER",
      ipAddress: "10.0.0.2",
    });
    expect(written.metadata).toMatchObject({ requestId: "req-2" });
    expect(JSON.stringify(written)).not.toMatch(/password|token|secret/i);
  });

  it("never fails the underlying operation", async () => {
    mockCreate.mockRejectedValue(new Error("db down"));

    await expect(
      logAnonymousAudit({ organizationId: "org-9", action: "REGISTER", entity: "User" }),
    ).resolves.toBeUndefined();
    expect(mockReportError).toHaveBeenCalled();
  });
});

describe("summarizeCheckPatchForAudit", () => {
  it("keeps field names and sizes but never photo bytes or values", () => {
    const summary = summarizeCheckPatchForAudit({
      done: true,
      valueText: "12.5",
      photoData: `data:image/jpeg;base64,${"A".repeat(1000)}`,
      photoId: "photo-1",
    });

    expect(summary).toEqual({ fields: ["done", "valueText", "photoData", "photoId"], valueTextLength: 4, photoId: "photo-1" });
    expect(JSON.stringify(summary)).not.toContain("A".repeat(100));
  });
});
