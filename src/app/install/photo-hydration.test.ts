/**
 * Phase 7.5B regression tests — confirmed-photo hydration survives reload.
 *
 * Installer detail/list and Ops detail queries must carry the photo id/status
 * (never storage keys) so confirmed photos still read as confirmed after a
 * reload — in the verification gate, the evidence labels and the preview
 * state. Pure gate-level checks pin the data contract; page invocations pin
 * the actual queries and component props.
 */
jest.mock("next/link", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("next/navigation", () => ({
  notFound: jest.fn(),
  redirect: jest.fn(),
}));

jest.mock("@/features/ops/components/StatusBadge", () => ({
  StatusBadge: () => null,
}));

jest.mock("@/components/ui/EmptyState", () => ({
  EmptyState: () => null,
}));

jest.mock("@/components/ui/Card", () => ({
  Card: () => null,
}));

jest.mock("@/features/installer/components/InstallerJob", () => ({
  InstallerJob: jest.fn(() => null),
}));

jest.mock("@/features/ops/components/OpsJobActions", () => ({
  OpsJobActions: () => null,
}));

jest.mock("@/lib/server-auth", () => ({
  getServerUserId: jest.fn().mockResolvedValue("user-1"),
  getServerOrgId: jest.fn().mockResolvedValue("org-1"),
  requireServerInstallerOrAbove: jest.fn().mockResolvedValue(undefined),
  requireServerOpsOrAdmin: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn().mockResolvedValue({ name: "Installer One" }) },
    job: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  },
}));

import InstallerJobPage from "./[id]/page";
import OpsJobDetail from "../ops/jobs/[id]/page";
import { InstallerJob } from "@/features/installer/components/InstallerJob";
import { prisma } from "@/lib/db";
import { gateState, type CheckLike } from "@/lib/domain";

const mockInstallerJob = InstallerJob as unknown as jest.Mock;
const mockJobFindFirst = prisma.job.findFirst as unknown as jest.Mock;

function photoCheck(photoStatus: string | null) {
  return {
    id: "check-1",
    label: "Photo",
    labelDe: "Foto",
    type: "PHOTO",
    required: true,
    unit: null,
    expectedMin: null,
    expectedMax: null,
    valueText: null,
    photoData: null,
    photoId: photoStatus ? "photo-1" : null,
    photoStatus,
    photoViewUrl: null,
    done: photoStatus === "CONFIRMED",
    order: 0,
  };
}

describe("verification gate data contract", () => {
  it("fails a confirmed photo whose status was dropped (the reload bug)", () => {
    const gate = gateState([photoCheck(null)] as unknown as CheckLike[]);
    expect(gate.canSubmit).toBe(false);
  });

  it("passes the same photo once its CONFIRMED status is hydrated", () => {
    const gate = gateState([photoCheck("CONFIRMED")] as unknown as CheckLike[]);
    expect(gate.canSubmit).toBe(true);
  });

  it.each(["PENDING", "FAILED", null])("keeps %s photos failing the gate", (status) => {
    const gate = gateState([photoCheck(status)] as unknown as CheckLike[]);
    expect(gate.canSubmit).toBe(false);
  });
});

describe("installer detail reload", () => {
  const job = {
    id: "job-1",
    jobNumber: "JOB-1",
    type: "INSTALL",
    status: "IN_PROGRESS",
    installerName: "Installer One",
    organizationId: "org-1",
    scheduledDate: new Date("2026-06-03"),
    checks: [
      {
        id: "check-1",
        label: "Photo",
        labelDe: "Foto",
        type: "PHOTO",
        required: true,
        valueText: null,
        photoData: null,
        photoId: "photo-1",
        done: true,
        order: 0,
        photo: { id: "photo-1", status: "CONFIRMED" },
      },
    ],
    building: { street: "Main St 1", city: "Berlin", postalCode: "10115", units: 4, heatingType: "Gas" },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockJobFindFirst.mockResolvedValue(job);
  });

  it("passes CONFIRMED photo status (and no storage keys) to the installer UI", async () => {
    const element = await InstallerJobPage({ params: Promise.resolve({ id: "job-1" }) });

    // The query loads photo id/status for hydration — never object keys.
    const query = mockJobFindFirst.mock.calls[0][0];
    expect(query.include.checks.include.photo).toEqual({ select: { id: true, status: true } });
    expect(JSON.stringify(query)).not.toContain("objectKey");

    // Locate the InstallerJob element in the tree (creation, not render).
    const stack: unknown[] = [element];
    let props: { initialChecks: CheckLike[] } | null = null;
    while (stack.length > 0) {
      const node = stack.pop() as { type?: unknown; props?: { children?: unknown } & Record<string, unknown> };
      if (node && typeof node === "object" && node.type === mockInstallerJob) {
        props = node.props as { initialChecks: CheckLike[] };
        break;
      }
      const children = node?.props?.children;
      if (Array.isArray(children)) stack.push(...children);
      else if (children) stack.push(children);
    }
    expect(props).not.toBeNull();
    expect(props!.initialChecks[0]).toMatchObject({ photoId: "photo-1", photoStatus: "CONFIRMED" });
    expect(JSON.stringify(props!.initialChecks[0])).not.toContain("objectKey");

    const gate = gateState(props!.initialChecks);
    expect(gate.canSubmit).toBe(true);
  });
});

describe("ops detail reload", () => {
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
      const props = (node as { props?: { children?: unknown } }).props;
      if (props) collectText(props.children, out);
    }
    return out;
  }

  const job = {
    id: "job-1",
    jobNumber: "JOB-1",
    type: "INSTALL",
    status: "SUBMITTED",
    installerName: "Installer One",
    organizationId: "org-1",
    checks: [
      {
        id: "check-1",
        label: "Photo",
        type: "PHOTO",
        required: true,
        valueText: null,
        photoData: null,
        photoId: "photo-1",
        done: true,
        unit: null,
        expectedMin: null,
        expectedMax: null,
        photo: { id: "photo-1", status: "CONFIRMED" },
      },
    ],
    visits: [{ id: "visit-1", date: new Date("2026-06-03"), reason: "Erstanfahrt" }],
    building: { street: "Main St 1", city: "Berlin", postalCode: "10115", units: 4, heatingType: "Gas" },
    subcontractor: { name: "Sub", region: "R" },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockJobFindFirst.mockResolvedValue(job);
  });

  it("labels a confirmed photo as confirmed after reload", async () => {
    const element = await OpsJobDetail({ params: Promise.resolve({ id: "job-1" }) });
    const text = collectText(element).join("\n");

    const query = mockJobFindFirst.mock.calls[0][0];
    expect(query.include.checks.include.photo).toEqual({ select: { id: true, status: true } });
    expect(text).toContain("Photo confirmed");
    expect(text).not.toContain("Photo incomplete");
  });
});
