import { createJob } from "@/app/actions";
import { verifyCsrfAction } from "@/lib/csrf";
import { requireActionOpsOrAdmin, getServerSession } from "@/lib/server-auth";
import { prisma } from "@/lib/db";
import { JobStatus, CheckType } from "@/lib/enums";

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
    subcontractor: { findFirst: jest.fn() },
    building: { findFirst: jest.fn(), create: jest.fn() },
    job: { create: jest.fn() },
  },
}));

describe("createJob server action", () => {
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
    const res = await createJob(
      {
        type: "INSTALL",
        scheduledDate: "2026-06-01",
        installerName: "M. Weber",
        subcontractorId: "sub-1",
        buildingStreet: "Friedrichstr. 10",
        buildingCity: "Berlin",
        buildingPostalCode: "10117",
      },
      "bad-csrf"
    );
    expect(res.success).toBe(false);
  });

  it("validates required fields", async () => {
    const res = await createJob(
      {
        type: "INSTALL",
        scheduledDate: "2026-06-01",
        installerName: "",
        subcontractorId: "sub-1",
        buildingStreet: "Friedrichstr. 10",
        buildingCity: "Berlin",
        buildingPostalCode: "10117",
      },
      "valid-csrf"
    );
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.message).toContain("Installer name is required");
    }
  });

  it("creates building and job with default checklist items", async () => {
    (prisma.subcontractor.findFirst as jest.Mock).mockResolvedValue({
      id: "sub-1",
      name: "HeizProfi Berlin",
      region: "Berlin",
    });

    (prisma.building.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.building.create as jest.Mock).mockResolvedValue({
      id: "bld-new-1",
      street: "Friedrichstr. 10",
      city: "Berlin",
      postalCode: "10117",
      units: 4,
    });

    (prisma.job.create as jest.Mock).mockImplementation(async ({ data }: { data: { jobNumber: string; type: string; status: string } }) => ({
      id: "job-new-1",
      jobNumber: data.jobNumber,
      type: data.type,
      status: data.status,
    }));

    const res = await createJob(
      {
        type: "INSTALL",
        scheduledDate: "2026-06-01",
        installerName: "M. Weber",
        subcontractorId: "sub-1",
        buildingStreet: "Friedrichstr. 10",
        buildingCity: "Berlin",
        buildingPostalCode: "10117",
        buildingUnits: 4,
      },
      "valid-csrf"
    );

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.id).toBe("job-new-1");
    }
    expect(prisma.job.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: "INSTALL",
          status: JobStatus.ASSIGNED,
          installerName: "M. Weber",
          organizationId: "org-test-1",
          buildingId: "bld-new-1",
          subcontractorId: "sub-1",
          checks: expect.objectContaining({
            create: expect.arrayContaining([
              expect.objectContaining({ label: "Photo: heat pump unit installed", type: CheckType.PHOTO }),
              expect.objectContaining({ label: "Pipework insulated", type: CheckType.BOOLEAN }),
            ]),
          }),
          visits: expect.objectContaining({
            create: [expect.objectContaining({ reason: "Initial Visit" })],
          }),
        }),
      })
    );
  });

  it("retries auto-generated jobNumber on P2002 collision and succeeds", async () => {
    (prisma.subcontractor.findFirst as jest.Mock).mockResolvedValue({
      id: "sub-1",
      name: "HeizProfi Berlin",
      region: "Berlin",
    });
    (prisma.building.findFirst as jest.Mock).mockResolvedValue({ id: "bld-1" });

    (prisma.job.create as jest.Mock)
      .mockRejectedValueOnce({ code: "P2002" })
      .mockImplementationOnce(async ({ data }: { data: { jobNumber: string } }) => ({
        id: "job-retry-1",
        jobNumber: data.jobNumber,
      }));

    const res = await createJob(
      {
        type: "INSTALL",
        scheduledDate: "2026-06-01",
        installerName: "M. Weber",
        subcontractorId: "sub-1",
        buildingStreet: "Friedrichstr. 10",
        buildingCity: "Berlin",
        buildingPostalCode: "10117",
      },
      "valid-csrf"
    );

    expect(res.success).toBe(true);
    expect(prisma.job.create).toHaveBeenCalledTimes(2);
    if (res.success) {
      expect(res.data.id).toBe("job-retry-1");
      expect(res.data.jobNumber).toMatch(/^FF-BER-/);
    }
  });

  it("fails immediately with ValidationError when an explicit jobNumber collides", async () => {
    (prisma.subcontractor.findFirst as jest.Mock).mockResolvedValue({
      id: "sub-1",
      name: "HeizProfi Berlin",
      region: "Berlin",
    });
    (prisma.building.findFirst as jest.Mock).mockResolvedValue({ id: "bld-1" });
    (prisma.job.create as jest.Mock).mockRejectedValue({ code: "P2002" });

    const res = await createJob(
      {
        jobNumber: "FF-DUP-1001",
        type: "INSTALL",
        scheduledDate: "2026-06-01",
        installerName: "M. Weber",
        subcontractorId: "sub-1",
        buildingStreet: "Friedrichstr. 10",
        buildingCity: "Berlin",
        buildingPostalCode: "10117",
      },
      "valid-csrf"
    );

    expect(res.success).toBe(false);
    expect(prisma.job.create).toHaveBeenCalledTimes(1);
    if (!res.success) {
      expect(res.message).toContain("already exists");
    }
  });
});
