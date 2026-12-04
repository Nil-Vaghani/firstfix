import { createTeamMember } from "@/app/actions";
import { verifyCsrfAction } from "@/lib/csrf";
import { requireActionRole, getServerSession } from "@/lib/server-auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { ForbiddenError } from "@/lib/errors";

jest.mock("next/headers", () => ({
  headers: jest.fn().mockResolvedValue(new Headers()),
}));

jest.mock("@/lib/rate-limit", () => ({
  checkServerActionRateLimit: jest.fn().mockResolvedValue({ allowed: true, retryAfterSec: 0 }),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/csrf", () => ({
  verifyCsrfAction: jest.fn(),
}));

jest.mock("@/lib/audit", () => ({
  logAudit: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/password", () => {
  const actual = jest.requireActual("@/lib/password");
  return {
    ...actual,
    hashPassword: jest.fn().mockResolvedValue("$2b$12$hashed"),
  };
});

jest.mock("@/lib/server-auth", () => ({
  requireActionRole: jest.fn(),
  requireActionOpsOrAdmin: jest.fn(),
  requireActionInstallerOrAbove: jest.fn(),
  getServerSession: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn(), create: jest.fn() },
  },
}));

describe("createTeamMember server action", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (verifyCsrfAction as jest.Mock).mockResolvedValue(true);
    (requireActionRole as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", organizationId: "org-1", role: "ORG_ADMIN" },
    });
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", organizationId: "org-1", role: "ORG_ADMIN", name: "Alex Becker" },
    });
  });

  it("rejects invalid CSRF token", async () => {
    (verifyCsrfAction as jest.Mock).mockResolvedValue(false);
    const res = await createTeamMember(
      { name: "Sam Lee", email: "sam@example.com", password: "StrongPass1!", role: "INSTALLER" },
      "bad-csrf",
    );
    expect(res.success).toBe(false);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("restricts creation to ORG_ADMIN or SUPER_ADMIN", async () => {
    (requireActionRole as jest.Mock).mockRejectedValueOnce(new ForbiddenError("Insufficient permissions"));
    const res = await createTeamMember(
      { name: "Sam Lee", email: "sam@example.com", password: "StrongPass1!", role: "INSTALLER" },
      "valid-csrf",
    );
    expect(res.success).toBe(false);
    expect(requireActionRole).toHaveBeenCalledWith("ORG_ADMIN", "SUPER_ADMIN");
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("blocks privilege escalation to ORG_ADMIN or SUPER_ADMIN", async () => {
    const res = await createTeamMember(
      {
        name: "Sam Lee",
        email: "sam@example.com",
        password: "StrongPass1!",
        role: "SUPER_ADMIN" as unknown as "INSTALLER",
      },
      "valid-csrf",
    );
    expect(res.success).toBe(false);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("enforces password strength and email format", async () => {
    const weakRes = await createTeamMember(
      { name: "Sam Lee", email: "sam@example.com", password: "weak", role: "INSTALLER" },
      "valid-csrf",
    );
    expect(weakRes.success).toBe(false);

    const badEmailRes = await createTeamMember(
      { name: "Sam Lee", email: "not-an-email", password: "StrongPass1!", role: "INSTALLER" },
      "valid-csrf",
    );
    expect(badEmailRes.success).toBe(false);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("rejects duplicate email addresses cleanly", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: "existing-1" });
    const res = await createTeamMember(
      { name: "Sam Lee", email: "Sam@Example.com", password: "StrongPass1!", role: "INSTALLER" },
      "valid-csrf",
    );
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.message).toContain("already exists");
    }
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("creates an ACTIVE user scoped to caller organizationId with minimized audit", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.user.create as jest.Mock).mockResolvedValue({
      id: "user-new-1",
      name: "Sam Lee",
      role: "INSTALLER",
    });

    const res = await createTeamMember(
      { name: "  Sam Lee ", email: "Sam@Example.com ", password: "StrongPass1!", role: "INSTALLER" },
      "valid-csrf",
    );

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data).toEqual({ id: "user-new-1", name: "Sam Lee", role: "INSTALLER" });
    }
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "sam@example.com",
        name: "Sam Lee",
        passwordHash: "$2b$12$hashed",
        role: "INSTALLER",
        organizationId: "org-1",
        status: "ACTIVE",
      }),
      select: { id: true, name: true, role: true },
    });
    expect(logAudit).toHaveBeenCalledWith({
      action: "TEAM_MEMBER_CREATE",
      entity: "User",
      entityId: "user-new-1",
      metadata: { role: "INSTALLER" },
    });
  });
});
