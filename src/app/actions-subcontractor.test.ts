import { createSubcontractor } from "@/app/actions";
import { verifyCsrfAction } from "@/lib/csrf";
import { requireActionOpsOrAdmin, getServerSession } from "@/lib/server-auth";
import { prisma } from "@/lib/db";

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

jest.mock("@/lib/server-auth", () => ({
  requireActionOpsOrAdmin: jest.fn(),
  requireActionInstallerOrAbove: jest.fn(),
  getServerSession: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    subcontractor: { findFirst: jest.fn(), create: jest.fn() },
  },
}));

describe("createSubcontractor server action", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (verifyCsrfAction as jest.Mock).mockResolvedValue(true);
    (requireActionOpsOrAdmin as jest.Mock).mockResolvedValue(undefined);
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { id: "user-ops-1", organizationId: "org-test-1", role: "OPS", name: "K. Fischer" },
    });
  });

  it("fails if CSRF token is invalid", async () => {
    (verifyCsrfAction as jest.Mock).mockResolvedValue(false);
    const res = await createSubcontractor(
      {
        name: "ThermaTech GmbH",
        region: "Berlin",
        contactName: "Klaus Weber",
      },
      "invalid-csrf"
    );
    expect(res.success).toBe(false);
  });

  it("validates required fields", async () => {
    const res = await createSubcontractor(
      {
        name: "A",
        region: "Berlin",
        contactName: "Klaus Weber",
      },
      "valid-csrf"
    );
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.message).toContain("Subcontractor company name must be at least 2 characters");
    }
  });

  it("rejects duplicate subcontractor name within the same organization", async () => {
    (prisma.subcontractor.findFirst as jest.Mock).mockResolvedValue({
      id: "sub-existing-1",
      name: "ThermaTech GmbH",
      organizationId: "org-test-1",
    });

    const res = await createSubcontractor(
      {
        name: "ThermaTech GmbH",
        region: "Berlin",
        contactName: "Klaus Weber",
      },
      "valid-csrf"
    );

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.message).toContain("already exists in your organization");
    }
  });

  it("successfully creates a new partner subcontractor", async () => {
    (prisma.subcontractor.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.subcontractor.create as jest.Mock).mockResolvedValue({
      id: "sub-new-123",
      name: "ThermaTech GmbH",
      region: "Berlin",
      contactName: "Klaus Weber",
      organizationId: "org-test-1",
    });

    const res = await createSubcontractor(
      {
        name: "ThermaTech GmbH",
        region: "Berlin",
        contactName: "Klaus Weber",
      },
      "valid-csrf"
    );

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.id).toBe("sub-new-123");
      expect(res.data.name).toBe("ThermaTech GmbH");
    }

    expect(prisma.subcontractor.create).toHaveBeenCalledWith({
      data: {
        name: "ThermaTech GmbH",
        region: "Berlin",
        contactName: "Klaus Weber",
        organizationId: "org-test-1",
      },
    });
  });
});
