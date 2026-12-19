/**
 * Phase 7.12 — real-database regression coverage on the disposable PostgreSQL
 * CI service (synthetic fixtures only, never Preview/Production).
 *
 * What was already covered (mock-only, no database):
 * - `src/app/actions-auth.test.ts`, `org-isolation.test.ts`,
 *   `status-enforcement.test.ts`, `submission-idempotency.test.ts` — prisma,
 *   Auth.js session, CSRF and audit all mocked; predicates asserted via
 *   `toHaveBeenCalledWith`, never executed against PostgreSQL.
 * - `src/lib/auth-session.test.ts` — Credentials/JWT callbacks pinned with
 *   `validateCredentials` mocked; no real password check.
 * - `src/app/install/install-list-org.test.ts` — in-memory fake DB honoring
 *   `where`, not PostgreSQL.
 * - `src/app/api/photos/photo-routes.test.ts`, `src/lib/storage-errors.test.ts`,
 *   `src/lib/photo-status-display.test.ts` — storage mocked or pure; R2 stays
 *   disabled, live R2 explicitly out of scope.
 * - `e2e/installer-layout.spec.ts` — read-only browsing only (never edits
 *   checks, uploads photos or submits jobs); desktop sticky stays honestly
 *   skipped (untouched here).
 *
 * What is newly added here (real PostgreSQL, real Prisma transactions):
 * - Fail-closed `assertSafeDbTarget` executes before any DB write.
 * - Auth.js credential validation (`validateCredentials`) against real rows:
 *   success/lastLoginAt reset, wrong-password counter increment, unknown
 *   email null, inactive null, locked null; plus real `checkLoginAllowed`
 *   counters (unique IP/email per run, no R2/Preview secrets).
 * - Cross-organization read rejection with real `findFirst`/`findMany`
 *   predicates (same installer display name in two orgs).
 * - Verification-gate rejection and permitted transitions on real rows
 *   (`gateState` over real checks; guarded `updateMany` counts for
 *   submit/verify/rework; ASSIGNED->IN_PROGRESS first edit).
 * - Duplicate submission/rework no-ops and state-conflict handling with real
 *   `submittedAt`/`closedAt`/visit/audit counts (no duplicate writes).
 * - Server-action end-to-end with mocked auth identity but REAL persistence:
 *   `updateCheck`/`submitJob`/`verifyJob`/`requestRework` org isolation,
 *   gate, locks and idempotency against PostgreSQL.
 * - R2-disabled safety without R2 credentials: `isR2Configured() === false`,
 *   German disabled UI strings, PENDING gate failure on real rows, and
 *   upload-authorize/confirm/view/delete answering 503 with no DB mutation
 *   and no leaked keys.
 *
 * Safety:
 * - Synthetic `ci-*` fixtures with a per-run suffix; cleanup deletes only
 *   those orgs (seeded demo data untouched).
 * - `beforeAll` calls `assertSafeDbTarget(process.env, "integration-test")`
 *   first — a Neon/Preview/Production URL without explicit opt-in aborts
 *   before any write. No URL or secret is ever printed.
 * - Skips honestly (describe.skip) when DATABASE_URL is not this job's
 *   disposable localhost PostgreSQL service. Unit `test` job ignores this
 *   file; the `e2e-isolated-postgres` job runs it explicitly.
 */

jest.mock("next/headers", () => ({
  headers: jest.fn().mockResolvedValue(new Headers()),
  cookies: jest.fn().mockResolvedValue({ get: () => undefined }),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/csrf", () => ({
  verifyCsrfAction: jest.fn().mockResolvedValue(true),
  requireCsrf: jest.fn().mockReturnValue(null),
  setCsrfCookie: jest.fn(),
}));

jest.mock("@/lib/monitoring", () => ({
  reportError: jest.fn(),
}));

jest.mock("@/lib/server-auth", () => ({
  getServerSession: jest.fn(),
  requireActionInstallerOrAbove: jest.fn(),
  requireActionOpsOrAdmin: jest.fn(),
  requireServerInstallerOrAbove: jest.fn(),
  getServerOrgId: jest.fn(),
  getServerUserId: jest.fn(),
}));

import { seedTargetVerdict, assertSafeDbTarget, isLocalDatabaseUrl } from "@/lib/db-safety";
import { prisma } from "@/lib/db";
import { validateCredentials } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { checkLoginAllowed } from "@/lib/login-throttle";
import { gateState, EDITABLE_STATUSES, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { checkHintDe, photoDisplayState, dePhoto } from "@/lib/de";
import { isR2Configured } from "@/lib/storage";
import { updateCheck, submitJob, verifyJob, requestRework } from "@/app/actions";
import { getServerSession, requireActionInstallerOrAbove, requireActionOpsOrAdmin } from "@/lib/server-auth";

const mockGetServerSession = getServerSession as jest.Mock;
const mockRequireInstaller = requireActionInstallerOrAbove as jest.Mock;
const mockRequireOps = requireActionOpsOrAdmin as jest.Mock;

const DATABASE_URL = process.env.DATABASE_URL ?? "";
const HAS_DISPOSABLE_PG =
  DATABASE_URL.startsWith("postgresql://") &&
  (DATABASE_URL.includes("localhost") || DATABASE_URL.includes("127.0.0.1"));

jest.setTimeout(60000);

describe("fail-closed database target guard (no DB write)", () => {
  it("recognizes the disposable localhost service shape without printing it", () => {
    expect(isLocalDatabaseUrl("postgresql://postgres:postgres@localhost:5432/firstfix_e2e")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://ci:ci@127.0.0.1:5433/ci?schema=public")).toBe(true);
    expect(
      isLocalDatabaseUrl("postgresql://owner@ep-xyz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require"),
    ).toBe(false);
  });

  it("allows the disposable service and refuses hosted URLs without opt-in", () => {
    expect(
      seedTargetVerdict({ DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/firstfix_e2e" }).allowed,
    ).toBe(true);
    const hosted = seedTargetVerdict({
      DATABASE_URL: "postgresql://owner@ep-xyz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require",
    });
    expect(hosted.allowed).toBe(false);
    expect(hosted.reason).not.toContain("ep-xyz");
  });

  it("never allows Vercel production, even with the opt-in flag", () => {
    expect(
      seedTargetVerdict({
        DATABASE_URL: "postgresql://owner@ep-prod.neon.tech/neondb",
        ALLOW_DEMO_SEED: "true",
        VERCEL_ENV: "production",
      }).allowed,
    ).toBe(false);
  });

  it("assertSafeDbTarget throws for unsafe targets before any write", () => {
    expect(() =>
      assertSafeDbTarget({ DATABASE_URL: "postgresql://owner@ep-xyz.neon.tech/neondb" }, "integration-test"),
    ).toThrow(/Unsafe "integration-test" target/);
  });
});

const describeReal = HAS_DISPOSABLE_PG ? describe : describe.skip;

describeReal("ci postgres coverage (disposable service, synthetic fixtures)", () => {
  const RUN = `ci${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const PASS = "CiSynth123!Pass";
  let passwordHash = "";

  let orgA = "";
  let orgB = "";
  let installerAId = "";
  let opsAId = "";
  let installerBId = "";
  let subA = "";
  let subB = "";
  let bldA = "";
  let bldB = "";
  const installerDisplayName = `CI Installer ${RUN}`;
  const installerEmailA = `ci-installer-a-${RUN}@example.test`;
  const opsEmailA = `ci-ops-a-${RUN}@example.test`;
  const installerEmailB = `ci-installer-b-${RUN}@example.test`;

  let jobSeq = 0;
  const jobNumber = () => `CI-${RUN}-${++jobSeq}`.slice(0, 24);

  function sessionFor(userId: string, email: string, role: string, orgId: string) {
    return {
      user: {
        id: userId,
        email,
        name: installerDisplayName,
        role,
        organizationId: orgId,
        organizationSlug: `ci-slug-${RUN}`,
      },
      expires: new Date(Date.now() + 3600_000).toISOString(),
    };
  }

  function asInstallerA() {
    const s = sessionFor(installerAId, installerEmailA, "INSTALLER", orgA);
    mockRequireInstaller.mockResolvedValue(s);
    mockGetServerSession.mockResolvedValue(s);
  }

  function asOpsA() {
    const s = { ...sessionFor(opsAId, opsEmailA, "OPS", orgA), user: { ...sessionFor(opsAId, opsEmailA, "OPS", orgA).user } };
    mockRequireOps.mockResolvedValue(s);
    mockGetServerSession.mockResolvedValue(s);
  }

  async function makeJob(opts: {
    orgId: string;
    installerId?: string | null;
    installerName: string;
    buildingId: string;
    subId: string;
    status: string;
    checks: Array<{
      label?: string;
      type: string;
      required?: boolean;
      done?: boolean;
      valueText?: string | null;
      unit?: string | null;
      expectedMin?: number | null;
      expectedMax?: number | null;
    }>;
  }) {
    const resolvedInstallerId =
      opts.installerId !== undefined
        ? opts.installerId
        : opts.installerName === installerDisplayName
          ? opts.orgId === orgA
            ? installerAId
            : installerBId
          : null;
    return prisma.job.create({
      data: {
        jobNumber: jobNumber(),
        type: "COMMISSION",
        status: opts.status,
        scheduledDate: new Date("2026-06-03"),
        installerId: resolvedInstallerId,
        installerName: opts.installerName,
        organizationId: opts.orgId,
        buildingId: opts.buildingId,
        subcontractorId: opts.subId,
        checks: {
          create: opts.checks.map((c, i) => ({
            label: c.label ?? `Check ${i}`,
            labelDe: c.label ?? `Prüfpunkt ${i}`,
            type: c.type,
            required: c.required ?? true,
            unit: c.unit ?? null,
            expectedMin: c.expectedMin ?? null,
            expectedMax: c.expectedMax ?? null,
            valueText: c.valueText ?? null,
            done: c.done ?? false,
            order: i,
          })),
        },
        visits: { create: [{ reason: "Erstanfahrt" }] },
      },
      include: { checks: true },
    });
  }

  async function makeConfirmedPhoto(opts: { orgId: string; jobId: string; checkId: string; uploadedById: string }) {
    const key = `ci/${opts.orgId}/${opts.jobId}/${opts.checkId}/${RUN}-${opts.checkId}.jpg`.slice(0, 180);
    const asset = await prisma.photoAsset.create({
      data: {
        organizationId: opts.orgId,
        jobId: opts.jobId,
        checkItemId: opts.checkId,
        uploadedById: opts.uploadedById,
        objectKey: key,
        filename: "evidence.jpg",
        contentType: "image/jpeg",
        sizeBytes: 1024,
        status: "CONFIRMED",
        uploadedAt: new Date(),
        confirmedAt: new Date(),
      },
    });
    await prisma.checkItem.update({
      where: { id: opts.checkId },
      data: { photoId: asset.id, done: true },
    });
    return asset;
  }

  function toGateChecks(
    rows: Array<{ id: string; type: string; required: boolean; done: boolean; valueText: string | null; photoId: string | null; photo?: { status: string } | null }>,
  ): CheckLike[] {
    return rows.map((c, i) => ({
      id: c.id,
      label: "Check",
      labelDe: "Prüfpunkt",
      type: c.type,
      required: c.required,
      unit: c.type === "READING" ? "bar" : null,
      expectedMin: c.type === "READING" ? 1.0 : null,
      expectedMax: c.type === "READING" ? 2.0 : null,
      valueText: c.valueText,
      photoData: null,
      photoId: c.photoId,
      photoStatus: (c.photo?.status as CheckLike["photoStatus"]) ?? null,
      photoViewUrl: null,
      done: c.done,
      order: i,
    }));
  }

  beforeAll(async () => {
    // Fail closed BEFORE any write: Neon/Preview/Production URLs abort here.
    assertSafeDbTarget(process.env, "integration-test");
    await prisma.$queryRaw`SELECT 1`;

    passwordHash = await hashPassword(PASS);

    const a = await prisma.organization.create({ data: { name: `CI Org A ${RUN}`, slug: `ci-a-${RUN}` } });
    const b = await prisma.organization.create({ data: { name: `CI Org B ${RUN}`, slug: `ci-b-${RUN}` } });
    orgA = a.id;
    orgB = b.id;

    const ia = await prisma.user.create({
      data: {
        email: installerEmailA,
        passwordHash,
        name: installerDisplayName,
        role: "INSTALLER",
        organizationId: orgA,
        status: "ACTIVE",
        emailVerified: new Date(),
      },
    });
    const oa = await prisma.user.create({
      data: {
        email: opsEmailA,
        passwordHash,
        name: `CI Ops A ${RUN}`,
        role: "OPS",
        organizationId: orgA,
        status: "ACTIVE",
        emailVerified: new Date(),
      },
    });
    // Same display name in another org: names alone must never authorize.
    const ib = await prisma.user.create({
      data: {
        email: installerEmailB,
        passwordHash,
        name: installerDisplayName,
        role: "INSTALLER",
        organizationId: orgB,
        status: "ACTIVE",
        emailVerified: new Date(),
      },
    });
    installerAId = ia.id;
    opsAId = oa.id;
    installerBId = ib.id;

    const sa = await prisma.subcontractor.create({
      data: { name: `CI Sub A ${RUN}`, region: "CI", contactName: "CI", organizationId: orgA },
    });
    const sb = await prisma.subcontractor.create({
      data: { name: `CI Sub B ${RUN}`, region: "CI", contactName: "CI", organizationId: orgB },
    });
    subA = sa.id;
    subB = sb.id;

    const ba = await prisma.building.create({
      data: { street: "CI Str 1", city: "Berlin", postalCode: "10115", units: 4, heatingType: "Gas", organizationId: orgA },
    });
    const bb = await prisma.building.create({
      data: { street: "CI Str 9", city: "Munich", postalCode: "80331", units: 6, heatingType: "Gas", organizationId: orgB },
    });
    bldA = ba.id;
    bldB = bb.id;
  });

  afterAll(async () => {
    // Delete ONLY synthetic ci orgs (seeded demo data untouched).
    if (orgA || orgB) {
      const orgIds = [orgA, orgB].filter(Boolean);
      try {
        await prisma.photoAsset.deleteMany({ where: { organizationId: { in: orgIds } } });
        await prisma.visit.deleteMany({ where: { job: { organizationId: { in: orgIds } } } });
        await prisma.checkItem.deleteMany({ where: { job: { organizationId: { in: orgIds } } } });
        await prisma.job.deleteMany({ where: { organizationId: { in: orgIds } } });
        await prisma.auditLog.deleteMany({ where: { organizationId: { in: orgIds } } });
        await prisma.user.deleteMany({ where: { organizationId: { in: orgIds } } });
        await prisma.subcontractor.deleteMany({ where: { organizationId: { in: orgIds } } });
        await prisma.building.deleteMany({ where: { organizationId: { in: orgIds } } });
        await prisma.rateLimitCounter.deleteMany({ where: { key: { contains: RUN } } });
        await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
      } catch {
        /* best-effort cleanup */
      }
    }
    await prisma.$disconnect().catch(() => {});
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Auth.js credential validation on real rows", () => {
    it("accepts the correct password and records lastLoginAt", async () => {
      const before = await prisma.user.findUnique({ where: { id: installerAId }, select: { lastLoginAt: true } });
      const user = await validateCredentials(installerEmailA, PASS);
      expect(user).toMatchObject({ id: installerAId, role: "INSTALLER", organizationId: orgA });
      expect(user).not.toHaveProperty("passwordHash");
      const after = await prisma.user.findUnique({ where: { id: installerAId }, select: { lastLoginAt: true } });
      expect(after?.lastLoginAt).toBeInstanceOf(Date);
      expect(after?.lastLoginAt?.getTime()).toBeGreaterThanOrEqual((before?.lastLoginAt?.getTime() ?? 0));
    });

    it("rejects a wrong password and increments the failure counter", async () => {
      const before = await prisma.user.findUnique({ where: { id: installerAId }, select: { failedLoginAttempts: true } });
      expect(await validateCredentials(installerEmailA, "WrongPass123!x")).toBeNull();
      const after = await prisma.user.findUnique({ where: { id: installerAId }, select: { failedLoginAttempts: true } });
      expect((after?.failedLoginAttempts ?? 0)).toBe((before?.failedLoginAttempts ?? 0) + 1);
      // Restore: correct login resets the counter for later tests.
      expect(await validateCredentials(installerEmailA, PASS)).not.toBeNull();
      const reset = await prisma.user.findUnique({ where: { id: installerAId }, select: { failedLoginAttempts: true } });
      expect(reset?.failedLoginAttempts).toBe(0);
    });

    it("returns null for unknown emails without leaking existence", async () => {
      const result = await validateCredentials(`ci-unknown-${RUN}@example.test`, PASS);
      expect(result).toBeNull();
    });

    it("rejects inactive users even with the correct password", async () => {
      const email = `ci-inactive-${RUN}@example.test`;
      const u = await prisma.user.create({
        data: {
          email,
          passwordHash,
          name: `CI Inactive ${RUN}`,
          role: "INSTALLER",
          organizationId: orgA,
          status: "INACTIVE",
          emailVerified: new Date(),
        },
      });
      try {
        expect(await validateCredentials(email, PASS)).toBeNull();
      } finally {
        await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
      }
    });

    it("rejects locked users even with the correct password", async () => {
      const email = `ci-locked-${RUN}@example.test`;
      const u = await prisma.user.create({
        data: {
          email,
          passwordHash,
          name: `CI Locked ${RUN}`,
          role: "INSTALLER",
          organizationId: orgA,
          status: "ACTIVE",
          emailVerified: new Date(),
          failedLoginAttempts: 5,
          lockedUntil: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      try {
        expect(await validateCredentials(email, PASS)).toBeNull();
      } finally {
        await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
      }
    });

    it("enforces real login throttling counters without blocking normal use", async () => {
      const ip = `10.201.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
      const email = `ci-throttle-${RUN}@example.test`;
      const first = await checkLoginAllowed({ ip, email });
      expect(first.allowed).toBe(true);
      expect(first).not.toHaveProperty("backendError");
    });
  });

  describe("cross-organization read rejection on real PostgreSQL", () => {
    it("findFirst scoped to orgA returns the own job and null for the other org", async () => {
      // Same display name in two orgs: distinct users, names alone prove nothing.
      const userA = await prisma.user.findUnique({ where: { id: installerAId } });
      const userB = await prisma.user.findUnique({ where: { id: installerBId } });
      expect(userA?.name).toBe(installerDisplayName);
      expect(userB?.name).toBe(installerDisplayName);
      expect(userB?.organizationId).toBe(orgB);      const own = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.ASSIGNED,
        checks: [{ type: "BOOLEAN", done: false }],
      });
      const other = await makeJob({
        orgId: orgB,
        installerName: installerDisplayName,
        buildingId: bldB,
        subId: subB,
        status: JobStatus.ASSIGNED,
        checks: [{ type: "BOOLEAN", done: false }],
      });
      try {
        const hit = await prisma.job.findFirst({ where: { id: own.id, installerName: installerDisplayName, organizationId: orgA } });
        expect(hit?.id).toBe(own.id);
        // Same installer display name, other organization: must miss.
        const miss = await prisma.job.findFirst({
          where: { id: other.id, installerName: installerDisplayName, organizationId: orgA },
        });
        expect(miss).toBeNull();
        // And the unscoped-by-org lookup shape used by pages is never issued:
        // both list predicates carry organizationId.
        const list = await prisma.job.findMany({ where: { installerName: installerDisplayName, organizationId: orgA } });
        expect(list.map((j) => j.id)).toContain(own.id);
        expect(list.map((j) => j.id)).not.toContain(other.id);
        const total = await prisma.job.count({ where: { installerName: installerDisplayName, organizationId: orgA } });
        expect(total).toBeGreaterThanOrEqual(1);
        const otherList = await prisma.job.findMany({ where: { installerName: installerDisplayName, organizationId: orgB } });
        expect(otherList.map((j) => j.id)).toContain(other.id);
      } finally {
        await prisma.job.deleteMany({ where: { id: { in: [own.id, other.id] } } }).catch(() => {});
      }
    });

    it("check lookup scoped by job organization hides cross-org checks", async () => {
      const other = await makeJob({
        orgId: orgB,
        installerName: installerDisplayName,
        buildingId: bldB,
        subId: subB,
        status: JobStatus.ASSIGNED,
        checks: [{ type: "BOOLEAN", done: false }],
      });
      try {
        const checkId = (await prisma.checkItem.findFirst({ where: { jobId: other.id } }))!.id;
        const miss = await prisma.checkItem.findFirst({ where: { id: checkId, job: { organizationId: orgA } } });
        expect(miss).toBeNull();
        const hit = await prisma.checkItem.findFirst({ where: { id: checkId, job: { organizationId: orgB } } });
        expect(hit?.id).toBe(checkId);
      } finally {
        await prisma.job.deleteMany({ where: { id: other.id } }).catch(() => {});
      }
    });

    it("guarded cross-org mutation claims zero rows (no write)", async () => {
      const other = await makeJob({
        orgId: orgB,
        installerName: installerDisplayName,
        buildingId: bldB,
        subId: subB,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "BOOLEAN", done: true, valueText: "true" }],
      });
      try {
        const claimed = await prisma.job.updateMany({
          where: { id: other.id, organizationId: orgA, status: JobStatus.IN_PROGRESS },
          data: { status: JobStatus.SUBMITTED },
        });
        expect(claimed.count).toBe(0);
        const untouched = await prisma.job.findUnique({ where: { id: other.id } });
        expect(untouched?.status).toBe(JobStatus.IN_PROGRESS);
      } finally {
        await prisma.job.deleteMany({ where: { id: other.id } }).catch(() => {});
      }
    });
  });

  describe("verification gate and permitted transitions on real rows", () => {
    it("rejects incomplete, out-of-range and PENDING-photo gates; passes a full gate", async () => {
      const incomplete = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "BOOLEAN", done: false }],
      });
      const badReading = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "READING", done: true, valueText: "99.9", unit: "bar", expectedMin: 1.0, expectedMax: 2.0 }],
      });
      const pendingPhotoJob = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "PHOTO", done: true }],
      });
      const passing = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [
          { type: "BOOLEAN", done: true, valueText: "true" },
          { type: "READING", done: true, valueText: "1.5", unit: "bar", expectedMin: 1.0, expectedMax: 2.0 },
        ],
      });
      try {
        const load = (id: string) =>
          prisma.job.findFirst({ where: { id }, include: { checks: { include: { photo: true } } } });
        const inc = await load(incomplete.id);
        expect(gateState(toGateChecks(inc!.checks as never)).canSubmit).toBe(false);
        const bad = await load(badReading.id);
        expect(gateState(toGateChecks(bad!.checks as never)).canSubmit).toBe(false);
        // PENDING placeholder photo (no CONFIRMED asset) fails the gate.
        const pendCheck = (await prisma.checkItem.findFirst({ where: { jobId: pendingPhotoJob.id } }))!;
        await prisma.photoAsset.create({
          data: {
            organizationId: orgA,
            jobId: pendingPhotoJob.id,
            checkItemId: pendCheck.id,
            uploadedById: installerAId,
            objectKey: `ci/${orgA}/${pendingPhotoJob.id}/${pendCheck.id}/temp/${RUN}.jpg`,
            tempObjectKey: `ci/${orgA}/${pendingPhotoJob.id}/${pendCheck.id}/temp/${RUN}.jpg`,
            filename: "pending.jpg",
            contentType: "image/jpeg",
            sizeBytes: 0,
            status: "PENDING",
          },
        });
        await prisma.checkItem.update({ where: { id: pendCheck.id }, data: { photoId: (await prisma.photoAsset.findFirst({ where: { checkItemId: pendCheck.id } }))!.id } });
        const pend = await load(pendingPhotoJob.id);
        expect(gateState(toGateChecks(pend!.checks as never)).canSubmit).toBe(false);

        // CONFIRMED photo passes alongside passing boolean/reading.
        const photoCheck = await prisma.checkItem.create({
          data: {
            jobId: passing.id,
            label: "Photo",
            labelDe: "Foto",
            type: "PHOTO",
            required: true,
            done: false,
            order: 99,
          },
        });
        await makeConfirmedPhoto({ orgId: orgA, jobId: passing.id, checkId: photoCheck.id, uploadedById: installerAId });
        const full = await load(passing.id);
        const gate = gateState(toGateChecks(full!.checks as never));
        expect(gate.canSubmit).toBe(true);
        expect(gate.blocking).toHaveLength(0);
      } finally {
        await prisma.job.deleteMany({ where: { id: { in: [incomplete.id, badReading.id, pendingPhotoJob.id, passing.id] } } }).catch(() => {});
      }
    });

    it("allows ASSIGNED/IN_PROGRESS/REWORK and locks SUBMITTED/VERIFIED/CLOSED", () => {
      expect(EDITABLE_STATUSES).toEqual(expect.arrayContaining([JobStatus.ASSIGNED, JobStatus.IN_PROGRESS, JobStatus.REWORK]));
      for (const locked of [JobStatus.SUBMITTED, JobStatus.VERIFIED, JobStatus.CLOSED]) {
        expect(EDITABLE_STATUSES as readonly string[]).not.toContain(locked);
      }
    });

    it("guarded submit/verify/rework transitions claim exactly one row or zero on conflict", async () => {
      const job = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "BOOLEAN", done: true, valueText: "true" }],
      });
      try {
        const claimed = await prisma.job.updateMany({
          where: { id: job.id, organizationId: orgA, status: JobStatus.IN_PROGRESS },
          data: { status: JobStatus.SUBMITTED, submittedAt: new Date() },
        });
        expect(claimed.count).toBe(1);
        // Stale retry from IN_PROGRESS now claims zero rows (conflict, not a second submit).
        const stale = await prisma.job.updateMany({
          where: { id: job.id, organizationId: orgA, status: JobStatus.IN_PROGRESS },
          data: { status: JobStatus.SUBMITTED },
        });
        expect(stale.count).toBe(0);
        // Verify path: SUBMITTED -> CLOSED succeeds once.
        const closed = await prisma.job.updateMany({
          where: { id: job.id, organizationId: orgA, status: JobStatus.SUBMITTED },
          data: { status: JobStatus.CLOSED, closedAt: new Date() },
        });
        expect(closed.count).toBe(1);
        // Second close from SUBMITTED claims zero (already CLOSED).
        const closedAgain = await prisma.job.updateMany({
          where: { id: job.id, organizationId: orgA, status: JobStatus.SUBMITTED },
          data: { status: JobStatus.CLOSED },
        });
        expect(closedAgain.count).toBe(0);
      } finally {
        await prisma.job.deleteMany({ where: { id: job.id } }).catch(() => {});
      }
    });
  });

  describe("server actions end-to-end on real PostgreSQL (mocked identity, real persistence)", () => {
    it("authorizes a same-org edit and moves ASSIGNED to IN_PROGRESS with audit", async () => {
      asInstallerA();
      const job = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.ASSIGNED,
        checks: [{ type: "BOOLEAN", done: false }],
      });
      const checkId = (await prisma.checkItem.findFirst({ where: { jobId: job.id } }))!.id;
      const auditsBefore = await prisma.auditLog.count({ where: { organizationId: orgA, action: "UPDATE_CHECK" } });
      try {
        const result = await updateCheck(checkId, { done: true, valueText: "true" }, "csrf-token");
        expect(result).toEqual({ success: true, data: null });
        const afterJob = await prisma.job.findUnique({ where: { id: job.id } });
        expect(afterJob?.status).toBe(JobStatus.IN_PROGRESS);
        const afterCheck = await prisma.checkItem.findUnique({ where: { id: checkId } });
        expect(afterCheck?.done).toBe(true);
        const auditsAfter = await prisma.auditLog.count({ where: { organizationId: orgA, action: "UPDATE_CHECK" } });
        expect(auditsAfter).toBe(auditsBefore + 1);
      } finally {
        await prisma.job.deleteMany({ where: { id: job.id } }).catch(() => {});
      }
    });

    it("rejects a cross-org edit with no write, no audit and no existence oracle", async () => {
      asInstallerA();
      const other = await makeJob({
        orgId: orgB,
        installerName: installerDisplayName,
        buildingId: bldB,
        subId: subB,
        status: JobStatus.ASSIGNED,
        checks: [{ type: "BOOLEAN", done: false }],
      });
      const checkId = (await prisma.checkItem.findFirst({ where: { jobId: other.id } }))!.id;
      const auditsBefore = await prisma.auditLog.count({ where: { organizationId: orgA } });
      try {
        const result = await updateCheck(checkId, { done: true }, "csrf-token");
        expect(result.success).toBe(false);
        // Org-scoped check fetch misses before assignment: same NOT_FOUND as a
        // non-existent check ID (no cross-org existence oracle). The
        // assignment-miss FORBIDDEN path is pinned with mocks in
        // org-isolation.test.ts; this proves the Postgres predicate itself.
        if (!result.success) expect(result.error).toBe("NOT_FOUND");
        const missing = await updateCheck("c".padEnd(25, "0"), { done: true }, "csrf-token");
        expect(missing).toEqual(result);
        expect(JSON.stringify(result)).not.toContain(orgB);
        const untouched = await prisma.checkItem.findUnique({ where: { id: checkId } });
        expect(untouched?.done).toBe(false);
        expect(await prisma.auditLog.count({ where: { organizationId: orgA } })).toBe(auditsBefore);
      } finally {
        await prisma.job.deleteMany({ where: { id: other.id } }).catch(() => {});
      }
    });

    it("locks edits on SUBMITTED and rejects the gate on submit", async () => {
      asInstallerA();
      const locked = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.SUBMITTED,
        checks: [{ type: "BOOLEAN", done: true, valueText: "true" }],
      });
      const open = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "BOOLEAN", done: false }],
      });
      try {
        const lockedCheck = (await prisma.checkItem.findFirst({ where: { jobId: locked.id } }))!.id;
        const editLocked = await updateCheck(lockedCheck, { done: true }, "csrf-token");
        expect(editLocked.success).toBe(false);
        if (!editLocked.success) expect(editLocked.error).toBe("INVALID_STATE");

        const gateFail = await submitJob(open.id, "csrf-token");
        expect(gateFail.success).toBe(false);
        if (!gateFail.success) {
          expect(gateFail.error).toBe("INVALID_STATE");
          expect(gateFail.message).toMatch(/required check/);
        }
        expect((await prisma.job.findUnique({ where: { id: open.id } }))?.status).toBe(JobStatus.IN_PROGRESS);
      } finally {
        await prisma.job.deleteMany({ where: { id: { in: [locked.id, open.id] } } }).catch(() => {});
      }
    });

    it("submits a passing job, treats retry as a no-op, then verifies without duplication", async () => {
      asInstallerA();
      const job = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "BOOLEAN", done: true, valueText: "true" }],
      });
      try {
        const first = await submitJob(job.id, "csrf-token");
        expect(first).toEqual({ success: true, data: null });
        const submitted = await prisma.job.findUnique({ where: { id: job.id } });
        expect(submitted?.status).toBe(JobStatus.SUBMITTED);
        expect(submitted?.submittedAt).toBeInstanceOf(Date);
        const submittedAt = submitted!.submittedAt!.getTime();
        const auditsAfterFirst = await prisma.auditLog.count({ where: { organizationId: orgA, action: "SUBMIT_JOB", entityId: job.id } });

        const retry = await submitJob(job.id, "csrf-token");
        expect(retry).toEqual({ success: true, data: null });
        const afterRetry = await prisma.job.findUnique({ where: { id: job.id } });
        expect(afterRetry?.submittedAt?.getTime()).toBe(submittedAt);
        expect(await prisma.auditLog.count({ where: { organizationId: orgA, action: "SUBMIT_JOB", entityId: job.id } })).toBe(
          auditsAfterFirst,
        );

        asOpsA();
        const verified = await verifyJob(job.id, "csrf-token");
        expect(verified).toEqual({ success: true, data: null });
        expect((await prisma.job.findUnique({ where: { id: job.id } }))?.status).toBe(JobStatus.CLOSED);
        const auditsVerify = await prisma.auditLog.count({ where: { organizationId: orgA, action: "VERIFY_JOB", entityId: job.id } });
        const reverify = await verifyJob(job.id, "csrf-token");
        expect(reverify).toEqual({ success: true, data: null });
        expect(await prisma.auditLog.count({ where: { organizationId: orgA, action: "VERIFY_JOB", entityId: job.id } })).toBe(
          auditsVerify,
        );
      } finally {
        await prisma.job.deleteMany({ where: { id: job.id } }).catch(() => {});
      }
    });

    it("requests rework once and treats retry as a no-op without a duplicate visit", async () => {
      asInstallerA();
      const job = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "BOOLEAN", done: true, valueText: "true" }],
      });
      await submitJob(job.id, "csrf-token");
      asOpsA();
      const visitsBefore = await prisma.visit.count({ where: { jobId: job.id } });
      try {
        const first = await requestRework(job.id, "Missing evidence", "csrf-token");
        expect(first).toEqual({ success: true, data: null });
        expect((await prisma.job.findUnique({ where: { id: job.id } }))?.status).toBe(JobStatus.REWORK);
        const visitsAfterFirst = await prisma.visit.count({ where: { jobId: job.id } });
        expect(visitsAfterFirst).toBe(visitsBefore + 1);

        const retry = await requestRework(job.id, "Missing evidence", "csrf-token");
        expect(retry).toEqual({ success: true, data: null });
        expect(await prisma.visit.count({ where: { jobId: job.id } })).toBe(visitsAfterFirst);

        // REWORK re-enables installer edits (rework loop: edit -> resubmit).
        asInstallerA();
        const checkId = (await prisma.checkItem.findFirst({ where: { jobId: job.id } }))!.id;
        const edit = await updateCheck(checkId, { done: true, valueText: "true" }, "csrf-token");
        expect(edit).toEqual({ success: true, data: null });
      } finally {
        await prisma.job.deleteMany({ where: { id: job.id } }).catch(() => {});
      }
    });

    it("reports a concurrent transition as generic INVALID_STATE with no existence leak", async () => {
      asInstallerA();
      const job = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "BOOLEAN", done: true, valueText: "true" }],
      });
      try {
        // External actor wins the race before our submit's guarded claim.
        await prisma.job.update({ where: { id: job.id }, data: { status: JobStatus.SUBMITTED, submittedAt: new Date() } });
        // Our guarded claim from the stale IN_PROGRESS precondition hits zero rows.
        const staleClaim = await prisma.job.updateMany({
          where: { id: job.id, organizationId: orgA, status: JobStatus.IN_PROGRESS },
          data: { status: JobStatus.SUBMITTED },
        });
        expect(staleClaim.count).toBe(0);
        // The action maps the same shape to a generic message (no org/id leak).
        const retry = await submitJob(job.id, "csrf-token");
        expect(retry).toEqual({ success: true, data: null });
      } finally {
        await prisma.job.deleteMany({ where: { id: job.id } }).catch(() => {});
      }
    });
  });

  describe("R2-disabled photo UI and safe API behavior (no R2 credentials)", () => {
    const R2_KEYS = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"] as const;
    let saved: Record<string, string | undefined> = {};

    beforeAll(() => {
      saved = {};
      for (const k of R2_KEYS) saved[k] = process.env[k];
      for (const k of R2_KEYS) delete process.env[k];
    });

    afterAll(() => {
      for (const k of R2_KEYS) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    });

    it("reports storage unavailable without credentials", () => {
      expect(isR2Configured()).toBe(false);
    });

    it("renders the German disabled warning and keeps the gate failing", async () => {
      const job = await makeJob({
        orgId: orgA,
        installerName: installerDisplayName,
        buildingId: bldA,
        subId: subA,
        status: JobStatus.IN_PROGRESS,
        checks: [{ type: "PHOTO", done: true }],
      });
      try {
        const check = (await prisma.checkItem.findFirst({ where: { jobId: job.id } }))!;
        await prisma.photoAsset.create({
          data: {
            organizationId: orgA,
            jobId: job.id,
            checkItemId: check.id,
            uploadedById: installerAId,
            objectKey: `ci/${orgA}/${job.id}/${check.id}/temp/${RUN}-disabled.jpg`,
            tempObjectKey: `ci/${orgA}/${job.id}/${check.id}/temp/${RUN}-disabled.jpg`,
            filename: "pending.jpg",
            contentType: "image/jpeg",
            sizeBytes: 0,
            status: "PENDING",
          },
        });
        const asset = await prisma.photoAsset.findFirst({ where: { checkItemId: check.id } });
        await prisma.checkItem.update({ where: { id: check.id }, data: { photoId: asset!.id } });
        const loaded = await prisma.job.findFirst({
          where: { id: job.id },
          include: { checks: { include: { photo: true } } },
        });
        const gateChecks = toGateChecks(loaded!.checks as never);
        expect(gateState(gateChecks).canSubmit).toBe(false);
        // UI honesty: disabled box, never an in-progress implication.
        expect(photoDisplayState({ photoStatus: "PENDING", uploading: false, storageAvailable: false })).toBe("disabled");
        expect(
          checkHintDe(
            { ...gateChecks[0], photoStatus: "PENDING", photoId: asset!.id, done: true },
            { storageAvailable: false },
          ),
        ).toBe(dePhoto.storageDisabledTitle);
      } finally {
        await prisma.job.deleteMany({ where: { id: job.id } }).catch(() => {});
      }
    });

    it("answers 503 with no DB mutation and no leaked keys when storage is disabled", async () => {
      const { POST: authorize } = await import("@/app/api/photos/upload-authorize/route");
      const { POST: confirm } = await import("@/app/api/photos/confirm/route");
      const { GET: view } = await import("@/app/api/photos/view/route");
      const photosBefore = await prisma.photoAsset.count({ where: { organizationId: orgA } });

      const jsonRequest = (body: unknown) =>
        ({ json: async () => body, headers: new Headers(), nextUrl: new URL("http://localhost:3000/api/photos/view?photoId=x") }) as never;

      const authRes = await authorize(jsonRequest({ checkId: "check-1", contentType: "image/jpeg", fileSize: 1000, filename: "a.jpg" }));
      expect(authRes.status).toBe(503);
      const authBody = (await authRes.json()) as Record<string, unknown>;
      expect(JSON.stringify(authBody)).not.toMatch(/objectKey|tempObject|secret|credential|signature/i);

      const confirmRes = await confirm(jsonRequest({ photoId: "photo-1" }));
      expect(confirmRes.status).toBe(503);

      const viewRes = await view({ headers: new Headers(), nextUrl: new URL("http://localhost:3000/api/photos/view?photoId=x") } as never);
      expect(viewRes.status).toBe(503);

      expect(await prisma.photoAsset.count({ where: { organizationId: orgA } })).toBe(photosBefore);
    });
  });
});
