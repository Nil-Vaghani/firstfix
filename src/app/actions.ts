"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { EDITABLE_STATUSES, gateState, DEFAULT_CHECK_TEMPLATES, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { requireActionInstallerOrAbove, requireActionOpsOrAdmin, requireActionRole, getServerSession } from "@/lib/server-auth";
import { validateCheckId, validateCheckPatch, validateReason } from "@/lib/validation";
import { NotFoundError, InvalidStateError, AppError, ValidationError, errorResult, successResult, type ActionResult, ForbiddenError, RateLimitError } from "@/lib/errors";
import { hashPassword, validatePasswordStrength } from "@/lib/password";
import { reportError } from "@/lib/monitoring";
import { logAudit, summarizeCheckPatchForAudit } from "@/lib/audit";
import { verifyCsrfAction } from "@/lib/csrf";
import { checkServerActionRateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";

/**
 * Abuse guard for cookie-authenticated server actions. Throttles
 * job-mutation calls per client IP (x-real-ip first — see rate-limit.ts)
 * with a generous budget that normal installer/ops flows never hit.
 * Fail-closed: an unverified counter denies rather than running mutations
 * unthrottled.
 */
const JOB_MUTATION_RATE_LIMIT = 120;

type ActionErrorResult = { success: false; error: string; message: string };

async function requireActionRateLimit(): Promise<ActionErrorResult | null> {
  const [headerList, session] = await Promise.all([
    headers(),
    getServerSession().catch(() => null),
  ]);
  const verdict = await checkServerActionRateLimit(
    headerList,
    "job-mutation",
    JOB_MUTATION_RATE_LIMIT,
    undefined,
    session?.user?.id,
  );
  if (!verdict.allowed) {
    return errorResult(new RateLimitError()) as ActionErrorResult;
  }
  return null;
}

/**
 * CSRF guard for cookie-authenticated server actions. The token is passed as
 * an explicit argument (action invocations cannot set headers) and compared
 * against the double-submit cookie server-side. Returns an error result when
 * the token is missing or invalid — callers must not proceed.
 */
async function requireActionCsrf(csrfToken: string): Promise<ActionErrorResult | null> {
  if (!(await verifyCsrfAction(csrfToken))) {
    return errorResult(new Error("Invalid CSRF token")) as ActionErrorResult;
  }
  return null;
}

async function getUserOrgId(): Promise<string> {
  const session = await getServerSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.user.organizationId;
}

async function getUserId(): Promise<string> {
  const session = await getServerSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.user.id;
}

async function getUserRole(): Promise<string> {
  const session = await getServerSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.user.role;
}

/**
 * Verify that the current user (installer) is assigned to the job *and* that
 * the job belongs to the authenticated user's organization.
 * OPS and above roles bypass this check (their mutations remain scoped by
 * the organization filter on the main query).
 *
 * Authorization uses the immutable `installerId` foreign key (`User.id`),
 * never the mutable `installerName` display string. Legacy unlinked rows
 * (`installerId IS NULL`) are fail-closed for installers.
 */
async function verifyJobAssignment(jobId: string): Promise<void> {
  const role = await getUserRole();
  if (role === "OPS" || role === "ORG_ADMIN" || role === "SUPER_ADMIN") {
    return; // Ops and admins can access all jobs in their org
  }

  const userId = await getUserId();
  const orgId = await getUserOrgId();

  const job = await prisma.job.findFirst({
    where: { id: jobId, installerId: userId, organizationId: orgId },
    select: { id: true },
  });

  if (!job) {
    throw new ForbiddenError("You are not assigned to this job");
  }
}

/**
 * Installer updates one check (mark done / enter reading / attach photo).
 * Validates input, ensures job is editable, then updates the check.
 * If this is the first edit, moves job from ASSIGNED to IN_PROGRESS.
 *
 * Concurrency: the state precondition and all writes run inside one
 * transaction. Job state is re-read there, so a concurrent submit that locks
 * the job after our pre-read still blocks the edit. The ASSIGNED to
 * IN_PROGRESS move is a guarded best-effort transition — a concurrent first
 * edit may win it (count 0), which is a safe no-op, never an error.
 */
export async function updateCheck(
  checkId: string,
  patch: { done?: boolean; valueText?: string | null; photoData?: string | null; photoId?: string | null },
  csrfToken: string,
): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    const rateLimitError = await requireActionRateLimit();
    if (rateLimitError) return rateLimitError;

    // Authorization
    await requireActionInstallerOrAbove();

    // Input validation
    const validatedCheckId = validateCheckId(checkId);
    const validatedPatch = validateCheckPatch(patch);

    const orgId = await getUserOrgId();

    // Fetch check with job - scoped to organization. This locates the job;
    // the editable-state precondition is revalidated inside the transaction.
    const check = await prisma.checkItem.findFirst({
      where: {
        id: validatedCheckId,
        job: { organizationId: orgId },
      },
      include: { job: true },
    });

    if (!check) {
      throw new NotFoundError("Check");
    }

    // Resource-level authorization: installer must be assigned to this job
    await verifyJobAssignment(check.jobId);

    await prisma.$transaction(async (tx) => {
      // Re-read job state inside the transaction: a concurrent submit may
      // have locked the job after our pre-read (edits after submission).
      const freshJob = await tx.job.findFirst({
        where: { id: check.jobId, organizationId: orgId },
        select: { id: true, status: true },
      });
      if (!freshJob) {
        throw new NotFoundError("Check");
      }
      if (!EDITABLE_STATUSES.includes(freshJob.status as JobStatus)) {
        throw new InvalidStateError("Job is locked and cannot be edited");
      }

      // Handle photoId linking (for confirmed photos from R2)
      // Only validate photo assets for PHOTO-type checks. BOOLEAN and
      // READING checks may include photoId in patches (e.g. legacy data);
      // the gate correctly rejects non-confirmed photos regardless.
      if (
        validatedPatch.photoId !== undefined &&
        validatedPatch.photoId !== null &&
        check.type === "PHOTO"
      ) {
        // Verify the photo asset exists and belongs to this organization/check
        const photoAsset = await tx.photoAsset.findFirst({
          where: {
            id: validatedPatch.photoId,
            organizationId: orgId,
            checkItemId: validatedCheckId,
            status: "CONFIRMED",
          },
        });
        if (!photoAsset) {
          throw new InvalidStateError("Invalid or unconfirmed photo");
        }
      }

      // Update the check
      await tx.checkItem.update({
        where: { id: validatedCheckId },
        data: validatedPatch,
      });

      // First edit moves the job from ASSIGNED to IN_PROGRESS (guarded so a
      // concurrent first edit winning the transition is a no-op, not an error).
      if (freshJob.status === JobStatus.ASSIGNED) {
        await tx.job.updateMany({
          where: { id: check.jobId, status: JobStatus.ASSIGNED },
          data: { status: JobStatus.IN_PROGRESS },
        });
      }
    });

    await logAudit({
      action: "UPDATE_CHECK",
      entity: "CheckItem",
      entityId: validatedCheckId,
      // Minimized by design: field names plus value sizes only. Photo bytes
      // (photoData, up to 500KB base64) and any other content values are
      // never written to audit rows.
      metadata: summarizeCheckPatchForAudit(validatedPatch),
    });

    revalidatePath(`/install/${check.jobId}`);
    revalidatePath("/install");

    return successResult(null);
  } catch (error) {
    reportError(error, { action: "updateCheck", checkId });
    if (error instanceof AppError) {
      return errorResult(error);
    }
    return errorResult(new Error("Failed to update check"));
  }
}

/**
 * Installer submits the job — the verification gate is enforced server-side.
 * Only jobs with all required checks passing can be submitted.
 *
 * Concurrency and idempotency: the job plus its checks are re-read inside
 * one transaction, so the gate is evaluated on fresh data and the status
 * change is claimed with a guarded conditional update. A concurrent
 * transition between read and write claims zero rows and surfaces as a
 * generic state error (never a second submission). Retrying an already
 * SUBMITTED job is a success no-op that preserves the original submittedAt
 * and emits no duplicate audit event.
 */
export async function submitJob(jobId: string, csrfToken: string): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    const rateLimitError = await requireActionRateLimit();
    if (rateLimitError) return rateLimitError;

    // Authorization
    await requireActionInstallerOrAbove();

    // Input validation
    const validatedJobId = validateCheckId(jobId);

    const orgId = await getUserOrgId();

    // Resource-level authorization: installer must be assigned to this job
    await verifyJobAssignment(validatedJobId);

    // Gate evaluation, state precondition and status change happen atomically
    // inside one transaction on freshly re-read data.
    const outcome = await prisma.$transaction(async (tx) => {
      // Fetch job with checks - scoped to organization
      // Include photo asset to get photoStatus for verification gate
      const job = await tx.job.findFirst({
        where: {
          id: validatedJobId,
          organizationId: orgId,
        },
        include: {
          checks: {
            include: {
              photo: true, // Include photo asset for status check
            },
          },
        },
      });

      if (!job) {
        throw new NotFoundError("Job");
      }

      // Idempotent retry: an already SUBMITTED job is a success no-op.
      if (job.status === JobStatus.SUBMITTED) {
        return { transitioned: false, gateSummary: null as { requiredTotal: number; requiredPassing: number } | null };
      }

      if (!EDITABLE_STATUSES.includes(job.status as JobStatus)) {
        throw new InvalidStateError("Job is not open for submission");
      }

      // Check verification gate with photo status
      const checksForGate = job.checks.map((c) => ({
        ...c,
        photoId: c.photoId,
        photoStatus: c.photo?.status || null,
      })) as unknown as CheckLike[];

      // Check verification gate
      const gate = gateState(checksForGate);
      if (!gate.canSubmit) {
        throw new InvalidStateError(
          `Cannot submit: ${gate.blocking.length} required check(s) failing or incomplete`,
        );
      }

      // Claim the transition guarded on the observed status: a concurrent
      // transition (submit, verify, rework) claims zero rows and is reported
      // with the same generic message as a locked job — no existence oracle.
      const claimed = await tx.job.updateMany({
        where: { id: validatedJobId, organizationId: orgId, status: job.status },
        data: {
          status: JobStatus.SUBMITTED,
          submittedAt: new Date(),
        },
      });
      if (claimed.count !== 1) {
        throw new InvalidStateError("Job is not open for submission");
      }

      return {
        transitioned: true,
        gateSummary: { requiredTotal: gate.requiredTotal, requiredPassing: gate.requiredPassing },
      };
    });

    if (outcome.transitioned) {
      await logAudit({
        action: "SUBMIT_JOB",
        entity: "Job",
        entityId: validatedJobId,
        metadata: { gateState: outcome.gateSummary },
      });
    }

    revalidatePath(`/install/${validatedJobId}`);
    revalidatePath("/install");
    revalidatePath("/ops");

    return successResult(null);
  } catch (error) {
    reportError(error, { action: "submitJob", jobId });
    if (error instanceof AppError) {
      return errorResult(error);
    }
    return errorResult(new Error("Failed to submit job"));
  }
}

/**
 * Ops verifies a submitted job and closes it.
 * Only admin/ops users can verify jobs.
 *
 * Concurrency and idempotency: the state precondition and the close are one
 * atomic guarded transition. A concurrent verify/rework between read and
 * write claims zero rows and surfaces as the same generic state error.
 * Re-verifying an already CLOSED job is a success no-op (original closedAt
 * preserved, no duplicate audit event).
 */
export async function verifyJob(jobId: string, csrfToken: string): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    const rateLimitError = await requireActionRateLimit();
    if (rateLimitError) return rateLimitError;

    // Authorization check - only ops/admin can verify
    await requireActionOpsOrAdmin();

    // Input validation
    const validatedJobId = validateCheckId(jobId);

    const orgId = await getUserOrgId();

    const transitioned = await prisma.$transaction(async (tx) => {
      // Fetch job - scoped to organization, re-read inside the transaction.
      const job = await tx.job.findFirst({
        where: {
          id: validatedJobId,
          organizationId: orgId,
        },
        include: {
          checks: {
            include: {
              photo: true,
            },
          },
        },
      });

      if (!job) {
        throw new NotFoundError("Job");
      }

      // Idempotent retry: an already CLOSED job is a success no-op.
      if (job.status === JobStatus.CLOSED) {
        return false;
      }

      if (job.status !== JobStatus.SUBMITTED) {
        throw new InvalidStateError(
          `Only submitted jobs can be verified. Current status: ${job.status}`,
        );
      }

      // Check verification gate with photo status — a job with incomplete
      // or failing required checks cannot be verified.
      const checksForGate = job.checks.map((c) => ({
        ...c,
        photoId: c.photoId,
        photoStatus: c.photo?.status || null,
      })) as unknown as CheckLike[];

      const gate = gateState(checksForGate);
      if (!gate.canSubmit) {
        throw new InvalidStateError(
          `Cannot verify: ${gate.blocking.length} required check(s) failing or incomplete`,
        );
      }

      // Guarded close: a concurrent transition claims zero rows and is
      // reported with the same generic message — no existence oracle.
      const claimed = await tx.job.updateMany({
        where: { id: validatedJobId, organizationId: orgId, status: JobStatus.SUBMITTED },
        data: {
          status: JobStatus.CLOSED,
          closedAt: new Date(),
        },
      });
      if (claimed.count !== 1) {
        throw new InvalidStateError(
          `Only submitted jobs can be verified. Current status: ${job.status}`,
        );
      }
      return true;
    });

    if (transitioned) {
      await logAudit({
        action: "VERIFY_JOB",
        entity: "Job",
        entityId: validatedJobId,
      });
    }

    revalidatePath(`/ops/jobs/${validatedJobId}`);
    revalidatePath("/ops");

    return successResult(null);
  } catch (error) {
    reportError(error, { action: "verifyJob", jobId });
    if (error instanceof AppError) {
      return errorResult(error);
    }
    return errorResult(new Error("Failed to verify job"));
  }
}

/**
 * Ops rejects a submitted job — this schedules a return visit (a Mehrfachanfahrt).
 * Only admin/ops users can request rework.
 *
 * Concurrency and idempotency: the SUBMITTED precondition is enforced inside
 * the transaction and the status change is claimed with a guarded conditional
 * update, so a concurrent verify/rework can neither slip through nor create a
 * duplicate visit. Retrying an already REWORK job is a success no-op.
 */
export async function requestRework(jobId: string, reason: string, csrfToken: string): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    const rateLimitError = await requireActionRateLimit();
    if (rateLimitError) return rateLimitError;

    // Authorization check - only ops/admin can request rework
    await requireActionOpsOrAdmin();

    // Input validation
    const validatedJobId = validateCheckId(jobId);
    const validatedReason = validateReason(reason);

    const orgId = await getUserOrgId();

    const transitioned = await prisma.$transaction(async (tx) => {
      // Fetch job - scoped to organization, re-read inside the transaction so
      // the SUBMITTED precondition cannot be bypassed by a concurrent change.
      const job = await tx.job.findFirst({
        where: {
          id: validatedJobId,
          organizationId: orgId,
        },
      });

      if (!job) {
        throw new NotFoundError("Job");
      }

      // Idempotent retry: an already REWORK job creates no duplicate visit.
      if (job.status === JobStatus.REWORK) {
        return false;
      }

      if (job.status !== JobStatus.SUBMITTED) {
        throw new InvalidStateError(
          `Only submitted jobs can be sent to rework. Current status: ${job.status}`,
        );
      }

      // Claim the transition guarded on SUBMITTED, then create the follow-up
      // visit atomically. A concurrent verify/rework claims zero rows and is
      // reported with the same generic message — no visit is created.
      const claimed = await tx.job.updateMany({
        where: { id: validatedJobId, organizationId: orgId, status: JobStatus.SUBMITTED },
        data: {
          status: JobStatus.REWORK,
          reworkReason: validatedReason,
        },
      });
      if (claimed.count !== 1) {
        throw new InvalidStateError(
          `Only submitted jobs can be sent to rework. Current status: ${job.status}`,
        );
      }

      await tx.visit.create({
        data: {
          jobId: validatedJobId,
          reason: `Rework: ${validatedReason}`,
        },
      });
      return true;
    });

    if (transitioned) {
      await logAudit({
        action: "REQUEST_REWORK",
        entity: "Job",
        entityId: validatedJobId,
        metadata: { reason: validatedReason },
      });
    }

    revalidatePath(`/ops/jobs/${validatedJobId}`);
    revalidatePath("/ops");
    revalidatePath("/install");

    return successResult(null);
  } catch (error) {
    reportError(error, { action: "requestRework", jobId, reason });
    if (error instanceof AppError) {
      return errorResult(error);
    }
    return errorResult(new Error("Failed to request rework"));
  }
}

export type CreateJobInput = {
  jobNumber?: string;
  type: string;
  scheduledDate: string;
  installerId?: string;
  installerName: string;
  subcontractorId: string;
  buildingStreet: string;
  buildingCity: string;
  buildingPostalCode: string;
  buildingUnits?: number;
  buildingHeatingType?: string;
};

const createJobSchema = z.object({
  jobNumber: z.string().trim().max(40, "Job number cannot exceed 40 characters").optional(),
  type: z.string().trim().min(1).max(32),
  scheduledDate: z
    .string()
    .refine((v) => Boolean(v) && !isNaN(new Date(v).getTime()), "A valid scheduled date is required"),
  installerId: z.string().trim().min(1).max(64).optional(),
  installerName: z
    .string()
    .trim()
    .min(1, "Installer name is required")
    .max(100, "Installer name cannot exceed 100 characters"),
  subcontractorId: z
    .string()
    .trim()
    .min(1, "Subcontractor is required")
    .max(64, "Invalid subcontractor ID"),
  buildingStreet: z
    .string()
    .trim()
    .min(1, "Complete building address is required")
    .max(200, "Street address cannot exceed 200 characters"),
  buildingCity: z
    .string()
    .trim()
    .min(1, "Complete building address is required")
    .max(100, "City cannot exceed 100 characters"),
  buildingPostalCode: z
    .string()
    .trim()
    .min(1, "Complete building address is required")
    .max(20, "Postal code cannot exceed 20 characters"),
  buildingUnits: z.coerce
    .number()
    .int("Residential units must be a whole number")
    .min(1, "Residential units must be at least 1")
    .max(10000, "Residential units cannot exceed 10,000")
    .optional(),
  buildingHeatingType: z
    .string()
    .trim()
    .max(100, "Heating type cannot exceed 100 characters")
    .optional(),
});

/**
 * Creates a new job with its initial verification checklist and initial visit.
 * Restricts access to OPS or Admin roles within the authenticated organization.
 */
export async function createJob(input: CreateJobInput, csrfToken: string): Promise<ActionResult<{ id: string; jobNumber: string }>> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    const rateLimitError = await requireActionRateLimit();
    if (rateLimitError) return rateLimitError;

    await requireActionOpsOrAdmin();

    const parsed = createJobSchema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new ValidationError(parsed.error.issues[0]?.message || "Invalid job input"));
    }
    const valid = parsed.data;

    const orgId = await getUserOrgId();

    // Verify subcontractor belongs to organization
    const sub = await prisma.subcontractor.findFirst({
      where: { id: valid.subcontractorId, organizationId: orgId },
    });
    if (!sub) {
      throw new NotFoundError("Subcontractor");
    }

    // Find or create building in the organization
    let building = await prisma.building.findFirst({
      where: {
        organizationId: orgId,
        street: valid.buildingStreet,
        city: valid.buildingCity,
        postalCode: valid.buildingPostalCode,
      },
    });

    if (!building) {
      building = await prisma.building.create({
        data: {
          organizationId: orgId,
          street: valid.buildingStreet,
          city: valid.buildingCity,
          postalCode: valid.buildingPostalCode,
          units: valid.buildingUnits ?? 1,
          heatingType: valid.buildingHeatingType || "Gas heating (existing)",
        },
      });
    }

    // Resolve immutable installerId within the caller's organization
    let resolvedInstallerId: string | null = null;
    let resolvedInstallerName = valid.installerName;
    if (valid.installerId) {
      const assignedUser = await prisma.user.findFirst({
        where: { id: valid.installerId, organizationId: orgId, status: "ACTIVE" },
        select: { id: true, name: true },
      });
      if (!assignedUser) {
        throw new NotFoundError("Installer");
      }
      resolvedInstallerId = assignedUser.id;
      resolvedInstallerName = assignedUser.name || valid.installerName;
    } else if (typeof prisma.user?.findMany === "function") {
      // Link unambiguously if exactly one active user in this org shares the name
      const matches = await prisma.user.findMany({
        where: { organizationId: orgId, name: valid.installerName, status: "ACTIVE" },
        select: { id: true },
        take: 2,
      });
      if (matches.length === 1) {
        resolvedInstallerId = matches[0].id;
      }
    }

    const explicitJobNo = valid.jobNumber || null;
    const cityPrefix =
      valid.buildingCity
        .replace(/[^A-Za-z0-9]/g, "")
        .slice(0, 3)
        .toUpperCase() || "JOB";
    const jobType = (valid.type in DEFAULT_CHECK_TEMPLATES ? valid.type : "INSTALL") as keyof typeof DEFAULT_CHECK_TEMPLATES;
    const templates = DEFAULT_CHECK_TEMPLATES[jobType] || DEFAULT_CHECK_TEMPLATES.INSTALL;

    const createWithNumber = (jobNo: string) =>
      prisma.job.create({
        data: {
          jobNumber: jobNo,
          type: jobType,
          status: JobStatus.ASSIGNED,
          scheduledDate: new Date(valid.scheduledDate),
          installerId: resolvedInstallerId,
          installerName: resolvedInstallerName,
          organizationId: orgId,
          buildingId: building.id,
          subcontractorId: sub.id,
          checks: {
            create: templates.map((tpl, idx) => ({
              label: tpl.label,
              labelDe: tpl.labelDe,
              type: tpl.type,
              required: tpl.required,
              unit: tpl.unit ?? null,
              expectedMin: tpl.expectedMin ?? null,
              expectedMax: tpl.expectedMax ?? null,
              order: idx,
            })),
          },
          visits: {
            create: [
              {
                date: new Date(input.scheduledDate),
                reason: "Initial Visit",
              },
            ],
          },
        },
      });

    let newJob;
    const maxAttempts = explicitJobNo ? 1 : 5;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const candidateJobNo =
        explicitJobNo ??
        (attempt === 0
          ? `FF-${cityPrefix}-${Math.floor(1000 + Math.random() * 9000)}`
          : `FF-${cityPrefix}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`);
      try {
        newJob = await createWithNumber(candidateJobNo);
        break;
      } catch (err: unknown) {
        const isUniqueViolation =
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: unknown }).code === "P2002";
        if (!isUniqueViolation) throw err;
        if (explicitJobNo) {
          throw new ValidationError(`A job with number "${explicitJobNo}" already exists.`);
        }
        if (attempt === maxAttempts - 1) {
          throw err;
        }
      }
    }
    if (!newJob) {
      throw new Error("Failed to create job");
    }

    await logAudit({
      action: "JOB_CREATE",
      entity: "Job",
      entityId: newJob.id,
      metadata: { jobNumber: newJob.jobNumber, type: newJob.type, subcontractor: sub.name },
    });

    revalidatePath("/ops");
    revalidatePath("/install");

    return successResult({ id: newJob.id, jobNumber: newJob.jobNumber });
  } catch (error) {
    reportError(error, { action: "createJob", type: input.type });
    if (error instanceof AppError) {
      return errorResult(error);
    }
    return errorResult(new Error("Failed to create job"));
  }
}

export interface CreateSubcontractorInput {
  name: string;
  region: string;
  contactName: string;
}

const createSubcontractorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Subcontractor company name must be at least 2 characters")
    .max(100, "Subcontractor company name cannot exceed 100 characters"),
  region: z
    .string()
    .trim()
    .min(2, "Region must be at least 2 characters")
    .max(100, "Region cannot exceed 100 characters"),
  contactName: z
    .string()
    .trim()
    .min(2, "Primary contact name must be at least 2 characters")
    .max(100, "Primary contact name cannot exceed 100 characters"),
});

export async function createSubcontractor(
  input: CreateSubcontractorInput,
  csrfToken: string
): Promise<ActionResult<{ id: string; name: string }>> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    const rateLimitError = await requireActionRateLimit();
    if (rateLimitError) return rateLimitError;

    await requireActionOpsOrAdmin();

    const parsed = createSubcontractorSchema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new ValidationError(parsed.error.issues[0]?.message || "Invalid subcontractor input"));
    }
    const { name, region, contactName } = parsed.data;

    const orgId = await getUserOrgId();

    const existing = await prisma.subcontractor.findFirst({
      where: {
        organizationId: orgId,
        name,
      },
    });

    if (existing) {
      return errorResult(new ValidationError(`A subcontractor named "${name}" already exists in your organization.`));
    }

    const sub = await prisma.subcontractor.create({
      data: {
        name,
        region,
        contactName,
        organizationId: orgId,
      },
    });

    await logAudit({
      action: "SUBCONTRACTOR_CREATE",
      entity: "Subcontractor",
      entityId: sub.id,
      metadata: { name: sub.name, region: sub.region, contactName: sub.contactName },
    });

    revalidatePath("/ops");

    return successResult({ id: sub.id, name: sub.name });
  } catch (error) {
    reportError(error, { action: "createSubcontractor" });
    if (error instanceof AppError) {
      return errorResult(error);
    }
    return errorResult(new Error("Failed to create subcontractor"));
  }
}

export type AssignableTeamRole = "INSTALLER" | "OPS" | "SUBCONTRACTOR_MANAGER";

export interface CreateTeamMemberInput {
  name: string;
  email: string;
  password: string;
  role: AssignableTeamRole;
}

const createTeamMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be between 2 and 100 characters")
    .max(100, "Full name must be between 2 and 100 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "A valid email address is required")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "A valid email address is required"),
  password: z.string(),
  role: z.enum(["INSTALLER", "OPS", "SUBCONTRACTOR_MANAGER"], {
    message: "Invalid team role",
  }),
});

/**
 * Creates a team member (installer, ops manager, or subcontractor manager)
 * inside the caller's own organization. Strictly restricted to ORG_ADMIN or
 * SUPER_ADMIN; privilege escalation to ORG_ADMIN/SUPER_ADMIN is rejected.
 */
export async function createTeamMember(
  input: CreateTeamMemberInput,
  csrfToken: string,
): Promise<ActionResult<{ id: string; name: string; role: string }>> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    const rateLimitError = await requireActionRateLimit();
    if (rateLimitError) return rateLimitError;

    await requireActionRole("ORG_ADMIN", "SUPER_ADMIN");

    const parsed = createTeamMemberSchema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new ValidationError(parsed.error.issues[0]?.message || "Invalid team member input"));
    }
    const { name, email, password, role } = parsed.data;
    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return errorResult(new ValidationError(passwordCheck.errors.join(". ")));
    }

    const orgId = await getUserOrgId();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return errorResult(new ValidationError("A user with this email already exists."));
    }

    const passwordHash = await hashPassword(password);

    let member;
    try {
      member = await prisma.user.create({
        data: {
          email,
          name,
          passwordHash,
          role,
          organizationId: orgId,
          status: "ACTIVE",
          emailVerified: new Date(),
        },
        select: { id: true, name: true, role: true },
      });
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: unknown }).code === "P2002"
      ) {
        return errorResult(new ValidationError("A user with this email already exists."));
      }
      throw err;
    }

    await logAudit({
      action: "TEAM_MEMBER_CREATE",
      entity: "User",
      entityId: member.id,
      metadata: { role: member.role },
    });

    revalidatePath("/ops");

    return successResult({
      id: member.id,
      name: member.name ?? name,
      role: member.role,
    });
  } catch (error) {
    reportError(error, { action: "createTeamMember", role: input.role });
    if (error instanceof AppError) {
      return errorResult(error);
    }
    return errorResult(new Error("Failed to create team member"));
  }
}
