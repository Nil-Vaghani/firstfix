/**
 * Phase 7.6 regression tests — public self-service registration privilege
 * (`POST /api/register`, the live signup path used by the register page).
 *
 * The route hardcodes `role: "ORG_ADMIN"` and always mints a brand-new
 * organization (slug-taken is rejected): client-supplied `role` or
 * `organizationId` fields are never read, so an untrusted user can neither
 * escalate nor attach as admin to someone else's organization.
 */
jest.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn(), create: jest.fn() },
    organization: { findUnique: jest.fn(), create: jest.fn(), count: jest.fn() },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
}));

jest.mock("@/lib/csrf", () => ({
  setCsrfCookie: jest.fn(),
}));

jest.mock("@/lib/audit", () => ({
  logAnonymousAudit: jest.fn().mockResolvedValue(undefined),
}));

import { NextRequest } from "next/server";
import { POST } from "./route";
import { prisma } from "@/lib/db";
import { logAnonymousAudit } from "@/lib/audit";

const mockLogAnonymousAudit = logAnonymousAudit as jest.Mock;

function request(body: unknown): NextRequest {
  return { json: async () => body } as unknown as NextRequest;
}

const signup = {
  email: "new@example.com",
  password: "StrongPass123!",
  name: "New User",
  organizationName: "New Org",
  organizationSlug: "new-org",
};

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.user.findUnique as unknown as jest.Mock).mockResolvedValue(null);
  (prisma.organization.findUnique as unknown as jest.Mock).mockResolvedValue(null);
  (prisma.organization.create as unknown as jest.Mock).mockResolvedValue({ id: "org-new" });
  (prisma.user.create as unknown as jest.Mock).mockResolvedValue({ id: "user-1", email: signup.email });
  (prisma.$transaction as unknown as jest.Mock).mockImplementation(async (cb: (tx: unknown) => unknown) => {
    return cb(prisma);
  });
});

describe("public registration privilege", () => {
  it("creates ORG_ADMIN only under the newly created organization", async () => {
    const res = await POST(request(signup));

    expect(res.status).toBe(201);
    expect(prisma.organization.create).toHaveBeenCalledWith({
      data: { name: "New Org", slug: "new-org" },
    });
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "new@example.com",
        role: "ORG_ADMIN",
        organizationId: "org-new",
      }),
    });
  });

  it("ignores smuggled role and organizationId fields", async () => {
    const res = await POST(
      request({ ...signup, role: "SUPER_ADMIN", organizationId: "org-victim", status: "ACTIVE" }),
    );

    expect(res.status).toBe(201);
    const created = (prisma.user.create as unknown as jest.Mock).mock.calls[0][0];
    expect(created.data.role).toBe("ORG_ADMIN");
    expect(created.data.organizationId).toBe("org-new");
    expect(created.data.status).toBe("ACTIVE");
  });

  it("refuses to attach to an existing organization slug", async () => {
    (prisma.organization.findUnique as unknown as jest.Mock).mockResolvedValue({ id: "org-victim" });

    const res = await POST(request(signup));
    const data = (await res.json()) as { message?: string };

    expect(res.status).toBe(409);
    expect(data.message).toBe("Organization slug already taken");
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("refuses duplicate emails without leaking which check failed first", async () => {
    (prisma.user.findUnique as unknown as jest.Mock).mockResolvedValue({ id: "existing" });

    const res = await POST(request(signup));

    expect(res.status).toBe(409);
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.organization.create).not.toHaveBeenCalled();
  });

  it("handles concurrent duplicate email inside transaction atomically (returns 409)", async () => {
    (prisma.user.create as unknown as jest.Mock).mockRejectedValueOnce({ code: "P2002" });

    const res = await POST(request(signup));
    expect(res.status).toBe(409);
    const data = (await res.json()) as { message?: string };
    expect(data.message).toContain("already registered");
  });

  it("audits account creation with ids only (no emails, passwords or secrets)", async () => {
    await POST(request(signup));

    expect(mockLogAnonymousAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-new",
        userId: "user-1",
        action: "REGISTER",
        entity: "User",
        entityId: "user-1",
      }),
    );
    expect(JSON.stringify(mockLogAnonymousAudit.mock.calls[0][0])).not.toMatch(
      /password|DemoPass|secret/i,
    );
  });

  it("returns 400 on malformed JSON instead of 500", async () => {
    const badReq = {
      json: async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      },
    } as unknown as Parameters<typeof POST>[0];

    const res = await POST(badReq);
    expect(res.status).toBe(400);
  });

  it("normalizes email and organizationSlug to trimmed lowercase", async () => {
    const res = await POST(
      request({
        email: "  Alice@Example.COM ",
        password: "DemoPassword123!",
        name: "  Alice  ",
        organizationName: "  Acme Heat  ",
        organizationSlug: "  ACME-HEAT ",
      }),
    );

    expect(res.status).toBe(201);
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "alice@example.com",
          name: "Alice",
        }),
      }),
    );
    expect(prisma.organization.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: "Acme Heat",
          slug: "acme-heat",
        }),
      }),
    );
  });

  it("rejects public registration with 403 when disabled and an organization already exists", async () => {
    const prev = process.env.ALLOW_PUBLIC_REGISTRATION;
    process.env.ALLOW_PUBLIC_REGISTRATION = "false";
    (prisma.organization.count as unknown as jest.Mock).mockResolvedValue(1);

    try {
      const res = await POST(request(signup));
      expect(res.status).toBe(403);
      expect(prisma.organization.create).not.toHaveBeenCalled();
    } finally {
      if (prev === undefined) delete process.env.ALLOW_PUBLIC_REGISTRATION;
      else process.env.ALLOW_PUBLIC_REGISTRATION = prev;
    }
  });

  it("allows first-organization bootstrap when zero organizations exist even if registration is disabled", async () => {
    const prev = process.env.ALLOW_PUBLIC_REGISTRATION;
    process.env.ALLOW_PUBLIC_REGISTRATION = "false";
    (prisma.organization.count as unknown as jest.Mock).mockResolvedValue(0);

    try {
      const res = await POST(request(signup));
      expect(res.status).toBe(201);
      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({ isolationLevel: "Serializable" }),
      );
    } finally {
      if (prev === undefined) delete process.env.ALLOW_PUBLIC_REGISTRATION;
      else process.env.ALLOW_PUBLIC_REGISTRATION = prev;
    }
  });

  it("rejects concurrent first-org bootstrap serialization conflict (P2034) with 403", async () => {
    const prev = process.env.ALLOW_PUBLIC_REGISTRATION;
    process.env.ALLOW_PUBLIC_REGISTRATION = "false";
    (prisma.organization.count as unknown as jest.Mock).mockResolvedValue(0);
    (prisma.$transaction as unknown as jest.Mock).mockRejectedValueOnce({ code: "P2034" });

    try {
      const res = await POST(request(signup));
      expect(res.status).toBe(403);
    } finally {
      if (prev === undefined) delete process.env.ALLOW_PUBLIC_REGISTRATION;
      else process.env.ALLOW_PUBLIC_REGISTRATION = prev;
    }
  });
});
