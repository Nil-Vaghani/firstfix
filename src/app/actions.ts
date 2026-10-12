"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { EDITABLE_STATUSES, gateState, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { requireActionInstallerOrAbove, requireActionOpsOrAdmin, getServerSession } from "@/lib/server-auth";
import { validateCheckId, validateCheckPatch, validateReason } from "@/lib/validation";
import { NotFoundError, InvalidStateError, AppError, errorResult, successResult, type ActionResult, ForbiddenError, RateLimitError } from "@/lib/errors";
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

async function requireActionRateLimit(): Promise<ActionResult | null> {
  const headerList = await headers();
  const verdict = await checkServerActionRateLimit(headerList, "job-mutation", JOB_MUTATION_RATE_LIMIT);
  if (!verdict.allowed) {
    return errorResult(new RateLimitError());
  }
  return null;
}

/**
 * CSRF guard for cookie-authenticated server actions. The token is passed as
 * an explicit argument (action invocations cannot set headers) and compared
 * against the double-submit cookie server-side. Returns an error result when
 * the token is missing or invalid — callers must not proceed.
 */
async function requireActionCsrf(csrfToken: string): Promise<ActionResult | null> {
  if (!(await verifyCsrfAction(csrfToken))) {
    return errorResult(new Error("Invalid CSRF token"));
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

async function getUserName(): Promise<string> {
  const session = await getServerSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.user.name || "";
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
 * Cross-organization and unassigned jobs are both rejected with the same
 * generic ForbiddenError so job existence in another organization is not
 * leaked through distinct errors.
 */
async function verifyJobAssignment(jobId: string): Promise<void> {
  const role = await getUserRole();
  if (role === "OPS" || role === "ORG_ADMIN" || role === "SUPER_ADMIN" || role === "SUBCONTRACTOR_MANAGER") {
    return; // Ops and admins can access all jobs in their org
  }

  const userName = await getUserName();
  if (!userName) {
    throw new ForbiddenError("User profile incomplete");
  }

  // Organization comes exclusively from the Auth.js session — never from
  // client input — so a matching installerName in another organization does
  // not authorize access.
  const orgId = await getUserOrgId();

  const job = await prisma.job.findFirst({
    where: { id: jobId, installerName: userName, organizationId: orgId },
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
      if (validatedPatch.photoId !== undefined && validatedPatch.photoId !== null) {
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
          reason: `Nacharbeit: ${validatedReason}`,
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