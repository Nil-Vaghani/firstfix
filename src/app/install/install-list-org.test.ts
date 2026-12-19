/**
 * Phase 7.2 regression tests — installer job-list organization isolation.
 *
 * Proves `src/app/install/page.tsx` scopes the installer job list to the
 * authenticated user's organization from the Auth.js session helper
 * (`getServerOrgId`), in addition to the assignment filter:
 *
 * - an installer sees an appropriately assigned job in their own organization
 * - an installer cannot see another organization's job, even when the
 *   installer display name matches (names are not globally unique)
 *
 * The database is faked in-memory and honors the `where` predicate, so the
 * tests prove the query the page actually issues — not just a static string.
 */
jest.mock("next/link", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("@/features/ops/components/StatusBadge", () => ({
  StatusBadge: () => null,
}));

jest.mock("@/components/ui/EmptyState", () => ({
  EmptyState: () => null,
}));

jest.mock("@/lib/server-auth", () => ({
  getServerUserId: jest.fn(),
  getServerOrgId: jest.fn(),
  requireServerInstallerOrAbove: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    job: { findMany: jest.fn(), count: jest.fn() },
  },
}));

import InstallerList from "./page";
import { getServerUserId, getServerOrgId, requireServerInstallerOrAbove } from "@/lib/server-auth";
import { prisma } from "@/lib/db";

const mockGetUserId = getServerUserId as jest.Mock;
const mockGetOrgId = getServerOrgId as jest.Mock;
const mockRequire = requireServerInstallerOrAbove as jest.Mock;
const mockUserFind = prisma.user.findUnique as unknown as jest.Mock;
const mockFindMany = prisma.job.findMany as unknown as jest.Mock;
const mockCount = prisma.job.count as unknown as jest.Mock;

const OWN = {
  id: "job-own",
  jobNumber: "JOB-OWN-001",
  installerId: "user-installer-1",
  installerName: "Installer One",
  organizationId: "org-1",
  status: "ASSIGNED",
  scheduledDate: new Date("2026-06-03"),
  checks: [],
  building: { street: "Main St 1", city: "Berlin" },
};

const OTHER_ORG = {
  id: "job-other",
  jobNumber: "JOB-OTHER-999",
  installerId: "user-installer-2",
  installerName: "Installer One", // same display name, different organization
  organizationId: "org-2",
  status: "ASSIGNED",
  scheduledDate: new Date("2026-06-03"),
  checks: [],
  building: { street: "Other St 9", city: "Munich" },
};

const ALL_JOBS = [OWN, OTHER_ORG];

/** Collect every string leaf in a React element tree. */
function collectText(node: unknown, out: string[] = []): string[] {
  if (node == null || typeof node === "boolean") return out;
  if (typeof node === "string" || typeof node === "number") {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) collectText(child, out);
    return out;
  }
  if (typeof node === "object") {
    const el = node as { props?: unknown };
    if (el.props && typeof el.props === "object") {
      const props = el.props as { children?: unknown };
      collectText(props.children, out);
    }
  }
  return out;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetUserId.mockResolvedValue("user-installer-1");
  mockGetOrgId.mockResolvedValue("org-1");
  mockRequire.mockResolvedValue({
    user: { id: "user-installer-1", email: "installer@example.com", name: "Installer One", role: "INSTALLER", organizationId: "org-1", organizationSlug: "demo" },
  });
  mockUserFind.mockResolvedValue({ name: "Installer One" });

  // Fake database that honestly applies the where predicate, including
  // organizationId when the query provides it.
  mockFindMany.mockImplementation(async (args: { where?: Record<string, unknown> }) => {
    const where = args.where ?? {};
    return ALL_JOBS.filter((job) => {
      for (const [key, value] of Object.entries(where)) {
        if ((job as Record<string, unknown>)[key] !== value) return false;
      }
      return true;
    });
  });
  mockCount.mockImplementation(async (args: { where?: Record<string, unknown> }) => {
    const where = args.where ?? {};
    return ALL_JOBS.filter((job) => {
      for (const [key, value] of Object.entries(where)) {
        if ((job as Record<string, unknown>)[key] !== value) return false;
      }
      return true;
    }).length;
  });
});

describe("installer job-list organization isolation", () => {
  it("scopes both list and count queries to the session organization", async () => {
    await InstallerList({ searchParams: Promise.resolve({}) });

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ installerId: "user-installer-1", organizationId: "org-1" }),
      }),
    );
    expect(mockCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ installerId: "user-installer-1", organizationId: "org-1" }),
      }),
    );
    // The organization comes from the Auth.js session helper — the page
    // takes no organization argument, so no client value can influence it.
    expect(mockGetOrgId).toHaveBeenCalled();
  });

  it("shows an assigned job from the installer's own organization", async () => {
    const element = await InstallerList({ searchParams: Promise.resolve({}) });
    const text = collectText(element).join("\n");

    expect(text).toContain("JOB-OWN-001");
  });

  it("does not show another organization's job even with a matching installer name", async () => {
    const element = await InstallerList({ searchParams: Promise.resolve({}) });
    const text = collectText(element).join("\n");

    expect(text).not.toContain("JOB-OTHER-999");
    // The fake DB holds 2 same-name jobs; the org-scoped query returns 1.
    const returned = (await mockFindMany.mock.results[0]?.value) as unknown[];
    expect(returned).toHaveLength(1);
    expect(returned[0]).toMatchObject({ id: "job-own" });
    await expect(mockCount.mock.results[0]?.value).resolves.toBe(1);
  });
});
