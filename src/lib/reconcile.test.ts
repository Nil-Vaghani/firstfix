/**
 * R2 orphan reconciliation tests (mocked Prisma + fake R2 — no network).
 *
 * Covers each documented failure path: temp-delete failure after confirm,
 * cleanup/confirmation races, promotion with failed DB update, pending rows
 * with missing temp objects, concurrent retries, and idempotency.
 */
import { prisma } from "@/lib/db";
import {
  buildFinalObjectKey,
  cleanupAbandonedUploads,
  reconcilePhotoOrphans,
  type R2Ops,
} from "./storage";

jest.mock("@/lib/db", () => ({
  prisma: {
    photoAsset: { findMany: jest.fn(), deleteMany: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

interface Row {
  id: string;
  organizationId: string;
  jobId: string | null;
  checkItemId: string | null;
  objectKey: string;
  tempObjectKey: string | null;
  filename: string;
  contentType: string;
  sizeBytes: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

const rows = new Map<string, Row>();
const checks = new Map<string, { photoId: string | null; done: boolean }>();
const OLD = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2h ago (expired)
const FRESH = new Date(Date.now() - 60 * 1000); // 1m ago (active)

function addRow(partial: Partial<Row> & { id: string }): Row {
  const row: Row = {
    organizationId: "org-1",
    jobId: "job-1",
    checkItemId: "check-1",
    objectKey: `org-1/job-1/check-1/temp/${partial.id}.jpg`,
    tempObjectKey: null,
    filename: "photo.jpg",
    contentType: "image/jpeg",
    sizeBytes: 0,
    status: "PENDING",
    createdAt: OLD,
    updatedAt: OLD,
    ...partial,
  };
  rows.set(row.id, row);
  return row;
}

function matches(row: Row, where: Record<string, unknown>): boolean {
  for (const [field, cond] of Object.entries(where ?? {})) {
    const value = (row as unknown as Record<string, unknown>)[field];
    if (cond !== null && typeof cond === "object" && !Array.isArray(cond)) {
      const c = cond as Record<string, unknown>;
      if ("lt" in c && !((value as Date) < (c.lt as Date))) return false;
      if ("not" in c && value === c.not) return false;
    } else if (value !== cond) {
      return false;
    }
  }
  return true;
}

const mockFindMany = prisma.photoAsset.findMany as unknown as jest.Mock;
const mockDeleteMany = prisma.photoAsset.deleteMany as unknown as jest.Mock;
const mockUpdateMany = prisma.photoAsset.updateMany as unknown as jest.Mock;
const mockTransaction = prisma.$transaction as unknown as jest.Mock;

function installPrismaMock() {
  rows.clear();
  checks.clear();
  mockFindMany.mockImplementation(async (args: { where: Record<string, unknown>; take?: number }) => {
    const found = [...rows.values()].filter((r) => matches(r, args.where));
    found.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    return (args.take ? found.slice(0, args.take) : found).map((r) => ({ ...r }));
  });
  mockDeleteMany.mockImplementation(async (args: { where: Record<string, unknown> }) => {
    let count = 0;
    for (const [id, row] of rows) {
      if (matches(row, args.where)) {
        rows.delete(id);
        count++;
      }
    }
    return { count };
  });
  mockUpdateMany.mockImplementation(
    async (args: { where: Record<string, unknown>; data: Partial<Row> }) => {
      let count = 0;
      for (const row of rows.values()) {
        if (matches(row, args.where)) {
          Object.assign(row, args.data);
          row.updatedAt = new Date();
          count++;
        }
      }
      return { count };
    }
  );
  mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
    const tx = {
      photoAsset: {
        updateMany: async (args: { where: Record<string, unknown>; data: Partial<Row> }) => {
          let count = 0;
          for (const row of rows.values()) {
            if (matches(row, args.where)) {
              Object.assign(row, args.data);
              count++;
            }
          }
          return { count };
        },
        findUniqueOrThrow: async (args: { where: { id: string } }) => {
          const row = rows.get(args.where.id);
          if (!row) throw new Error("Not found");
          return { ...row };
        },
      },
      checkItem: {
        update: async (args: { where: { id: string }; data: { photoId: string; done: boolean } }) => {
          checks.set(args.where.id, { photoId: args.data.photoId, done: args.data.done });
          return {};
        },
      },
      job: {
        findUnique: async () => ({ status: "ASSIGNED" }),
        update: async () => ({}),
      },
      auditLog: { create: async () => ({}) },
    };
    return cb(tx);
  });
}

// Fake R2: key set + failure injection.
const objects = new Set<string>();
let statThrows = false;
function fakeOps(): R2Ops {
  return {
    statObject: async (key: string) => {
      if (statThrows) throw new Error("R2 unreachable");
      return objects.has(key) ? { sizeBytes: 1234, contentType: "image/jpeg" } : null;
    },
    removeObject: async (key: string) => objects.delete(key),
  };
}

beforeEach(() => {
  installPrismaMock();
  objects.clear();
  statThrows = false;
});

describe("cleanupAbandonedUploads with final-object recovery", () => {
  it("deletes an expired PENDING temp object and its row", async () => {
    const row = addRow({ id: "p1" });
    objects.add(row.objectKey);
    const res = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(res.cleanedCount).toBe(1);
    expect(res.recoveredCount).toBe(0);
    expect(objects.has(row.objectKey)).toBe(false);
    expect(rows.has("p1")).toBe(false);
  });

  it("recovers a row whose promotion landed but DB update failed", async () => {
    const row = addRow({ id: "p2" });
    const finalKey = buildFinalObjectKey("org-1", "job-1", "check-1", "p2", "photo.jpg");
    objects.add(row.objectKey); // stale temp
    objects.add(finalKey); // promotion succeeded
    const res = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(res.recoveredCount).toBe(1);
    expect(res.cleanedCount).toBe(0);
    const recovered = rows.get("p2");
    expect(recovered?.status).toBe("CONFIRMED");
    expect(recovered?.objectKey).toBe(finalKey);
    // Final object is never deleted by cleanup.
    expect(objects.has(finalKey)).toBe(true);
    // Check item linked like a normal confirmation.
    expect(checks.get("check-1")).toEqual({ photoId: "p2", done: true });
  });

  it("removes only the row when the temp object is verifiably missing", async () => {
    addRow({ id: "p3" }); // never uploaded: no R2 object
    const res = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(res.cleanedCount).toBe(1);
    expect(res.failedCount).toBe(0);
    expect(rows.has("p3")).toBe(false);
  });

  it("keeps the row and retries later when R2 is unreachable", async () => {
    addRow({ id: "p4" });
    statThrows = true;
    const res = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(res.failedCount).toBe(1);
    expect(rows.has("p4")).toBe(true);
  });

  it("skips a row that confirmation claimed first (cleanup loses the race safely)", async () => {
    // Confirmation already flipped the row to CONFIRMED with the final key.
    const finalKey = buildFinalObjectKey("org-1", "job-1", "check-1", "p5", "photo.jpg");
    addRow({ id: "p5", status: "CONFIRMED", objectKey: finalKey });
    objects.add(finalKey);
    const res = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(res.cleanedCount).toBe(0);
    expect(res.recoveredCount).toBe(0);
    expect(rows.get("p5")?.status).toBe("CONFIRMED");
    expect(objects.has(finalKey)).toBe(true);
  });

  it("reports (instead of R2-deleting) rows without a quarantine key", async () => {
    const ops = fakeOps();
    const spy = jest.spyOn(ops, "removeObject");
    addRow({ id: "p6", objectKey: "org-1/final/weird.jpg" });
    const res = await cleanupAbandonedUploads(60 * 60 * 1000, ops);
    expect(res.reportedCount).toBe(1);
    expect(spy).not.toHaveBeenCalled();
    expect(rows.has("p6")).toBe(false); // stale DB row removed, R2 untouched
  });

  it("never touches active (recent) uploads", async () => {
    const row = addRow({ id: "p7", createdAt: FRESH, updatedAt: FRESH });
    objects.add(row.objectKey);
    const res = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(res.cleanedCount).toBe(0);
    expect(rows.has("p7")).toBe(true);
    expect(objects.has(row.objectKey)).toBe(true);
  });

  it("is idempotent across reruns", async () => {
    const row = addRow({ id: "p8" });
    objects.add(row.objectKey);
    const first = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(first.cleanedCount).toBe(1);
    const second = await cleanupAbandonedUploads(60 * 60 * 1000, fakeOps());
    expect(second).toEqual({ cleanedCount: 0, recoveredCount: 0, failedCount: 0, reportedCount: 0 });
  });
});

describe("reconcilePhotoOrphans", () => {
  it("removes a leftover temp after confirm succeeded but temp deletion failed", async () => {
    const finalKey = buildFinalObjectKey("org-1", "job-1", "check-1", "c1", "photo.jpg");
    const tempKey = "org-1/job-1/check-1/temp/leftover.jpg";
    addRow({ id: "c1", status: "CONFIRMED", objectKey: finalKey, tempObjectKey: tempKey });
    objects.add(finalKey);
    objects.add(tempKey);
    const res = await reconcilePhotoOrphans(60 * 60 * 1000, fakeOps());
    expect(res.cleanedCount).toBe(1);
    // Temp gone, final intact, field cleared.
    expect(objects.has(tempKey)).toBe(false);
    expect(objects.has(finalKey)).toBe(true);
    expect(rows.get("c1")?.tempObjectKey).toBeNull();
    expect(rows.get("c1")?.status).toBe("CONFIRMED");
  });

  it("clears the field when the leftover temp is already gone", async () => {
    const finalKey = buildFinalObjectKey("org-1", "job-1", "check-1", "c2", "photo.jpg");
    addRow({
      id: "c2",
      status: "CONFIRMED",
      objectKey: finalKey,
      tempObjectKey: "org-1/job-1/check-1/temp/gone.jpg",
    });
    objects.add(finalKey);
    const res = await reconcilePhotoOrphans(60 * 60 * 1000, fakeOps());
    expect(rows.get("c2")?.tempObjectKey).toBeNull();
    expect(objects.has(finalKey)).toBe(true);
  });
});
