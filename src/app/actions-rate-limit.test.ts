/**
 * Phase 7.6 regression tests — job-mutation rate limiting.
 *
 * Server-action mutations (`updateCheck` standing in for all four — they
 * share `requireActionRateLimit`) are throttled per client IP with a
 * fail-closed backend policy, and client identity prefers the edge-set
 * `x-real-ip` over the spoofable `x-forwarded-for`.
 */
jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("next/headers", () => ({
  headers: jest.fn(),
}));

jest.mock("@/lib/csrf", () => ({
  verifyCsrfAction: jest.fn().mockResolvedValue(true),
}));

jest.mock("@/lib/audit", () => {
  const actual = jest.requireActual("@/lib/audit");
  return { ...actual, logAudit: jest.fn().mockResolvedValue(undefined) };
});

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn().mockResolvedValue({
    user: {
      id: "user-1",
      email: "installer@example.com",
      name: "Installer One",
      role: "INSTALLER",
      organizationId: "org-1",
      organizationSlug: "demo",
    },
    expires: new Date(Date.now() + 3600_000).toISOString(),
  }),
  requireActionInstallerOrAbove: jest.fn().mockResolvedValue({}),
  requireActionOpsOrAdmin: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    checkItem: { findFirst: jest.fn(), update: jest.fn() },
    job: { findFirst: jest.fn(), updateMany: jest.fn() },
    photoAsset: { findFirst: jest.fn() },
    visit: { create: jest.fn() },
    rateLimitCounter: { upsert: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { updateCheck } from "./actions";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";

const mockHeaders = headers as jest.Mock;
const mockUpsert = prisma.rateLimitCounter.upsert as unknown as jest.Mock;
const mockCheckUpdate = prisma.checkItem.update as unknown as jest.Mock;
const mockLogAudit = logAudit as jest.Mock;

function headersWith(ipHeaders: Record<string, string>): Headers {
  return new Headers(ipHeaders);
}

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.$transaction as unknown as jest.Mock).mockImplementation(async (cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  (prisma.rateLimitCounter.deleteMany as unknown as jest.Mock).mockResolvedValue({ count: 0 });
});

describe("job-mutation rate limiting", () => {
  it("rejects over-budget callers with 429 before any mutation", async () => {
    mockHeaders.mockResolvedValue(headersWith({ "x-real-ip": "10.0.0.1" }));
    mockUpsert.mockResolvedValue({ count: 121 });

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("RATE_LIMITED");
    }
    expect(mockCheckUpdate).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("fails closed when the counter backend is unreachable", async () => {
    mockHeaders.mockResolvedValue(headersWith({ "x-real-ip": "10.0.0.1" }));
    mockUpsert.mockRejectedValue(new Error("connection refused"));

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("RATE_LIMITED");
    }
    expect(mockCheckUpdate).not.toHaveBeenCalled();
  });

  it("keys the throttle on x-real-ip, ignoring spoofed x-forwarded-for", async () => {
    mockHeaders.mockResolvedValue(
      headersWith({ "x-real-ip": "10.0.0.1", "x-forwarded-for": "9.9.9.9, 10.0.0.1" }),
    );
    mockUpsert.mockResolvedValue({ count: 1 });
    (prisma.checkItem.findFirst as unknown as jest.Mock).mockResolvedValue({
      id: "check-1",
      jobId: "job-1",
      job: { id: "job-1", status: "ASSIGNED", organizationId: "org-1" },
    });
    (prisma.job.findFirst as unknown as jest.Mock).mockResolvedValue({ id: "job-1", status: "ASSIGNED" });
    mockCheckUpdate.mockResolvedValue({ id: "check-1" });
    (prisma.job.updateMany as unknown as jest.Mock).mockResolvedValue({ count: 1 });

    const result = await updateCheck("check-1", { done: true }, "csrf-token");

    expect(result).toEqual({ success: true, data: null });
    const key = mockUpsert.mock.calls[0][0].where.key as string;
    expect(key).toContain("job-mutation:10.0.0.1:");
    expect(key).toContain(":user-1:");
    expect(key).not.toContain("9.9.9.9");
  });
});
