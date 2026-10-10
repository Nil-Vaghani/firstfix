"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { EDITABLE_STATUSES, gateState, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { requireInstallerOrAbove, requireOpsOrAdmin, getSession } from "@/lib/auth";
import { validateCheckId, validateCheckPatch, validateReason } from "@/lib/validation";
import { NotFoundError, InvalidStateError, AppError, errorResult, successResult, type ActionResult, ForbiddenError } from "@/lib/errors";
import { reportError } from "@/lib/monitoring";
import { logAudit } from "@/lib/audit";
import { verifyCsrfAction } from "@/lib/csrf";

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
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.user.organizationId;
}

async function getUserName(): Promise<string> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.user.name || "";
}

async function getUserRole(): Promise<string> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session.user.role;
}

/**
 * Verify that the current user (installer) is assigned to the job.
 * OPS and above roles bypass this check.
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

  const job = await prisma.job.findFirst({
    where: { id: jobId, installerName: userName },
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
 */
export async function updateCheck(
  checkId: string,
  patch: { done?: boolean; valueText?: string | null; photoData?: string | null; photoId?: string | null },
  csrfToken: string,
): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    // Authorization
    await requireInstallerOrAbove();

    // Input validation
    const validatedCheckId = validateCheckId(checkId);
    const validatedPatch = validateCheckPatch(patch);

    const orgId = await getUserOrgId();

    // Fetch check with job - scoped to organization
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

    if (!EDITABLE_STATUSES.includes(check.job.status as JobStatus)) {
      throw new InvalidStateError("Job is locked and cannot be edited");
    }

    // Handle photoId linking (for confirmed photos from R2)
    if (validatedPatch.photoId !== undefined && validatedPatch.photoId !== null) {
      // Verify the photo asset exists and belongs to this organization/check
      const photoAsset = await prisma.photoAsset.findFirst({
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
    await prisma.checkItem.update({
      where: { id: validatedCheckId },
      data: validatedPatch,
    });

    // First edit moves the job from ASSIGNED to IN_PROGRESS.
    if (check.job.status === JobStatus.ASSIGNED) {
      await prisma.job.update({
        where: { id: check.jobId },
        data: { status: JobStatus.IN_PROGRESS },
      });
    }

    await logAudit({
      action: "UPDATE_CHECK",
      entity: "CheckItem",
      entityId: validatedCheckId,
      metadata: { patch: validatedPatch },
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
 */
export async function submitJob(jobId: string, csrfToken: string): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    // Authorization
    await requireInstallerOrAbove();

    // Input validation
    const validatedJobId = validateCheckId(jobId);

    const orgId = await getUserOrgId();

    // Resource-level authorization: installer must be assigned to this job
    await verifyJobAssignment(validatedJobId);

    // Fetch job with checks - scoped to organization
    // Include photo asset to get photoStatus for verification gate
    const job = await prisma.job.findFirst({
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

    // Update job status to SUBMITTED
    await prisma.job.update({
      where: { id: validatedJobId },
      data: {
        status: JobStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });

    await logAudit({
      action: "SUBMIT_JOB",
      entity: "Job",
      entityId: validatedJobId,
      metadata: { gateState: { requiredTotal: gate.requiredTotal, requiredPassing: gate.requiredPassing } },
    });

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
 */
export async function verifyJob(jobId: string, csrfToken: string): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    // Authorization check - only ops/admin can verify
    await requireOpsOrAdmin();

    // Input validation
    const validatedJobId = validateCheckId(jobId);

    const orgId = await getUserOrgId();

    // Fetch job - scoped to organization
    const job = await prisma.job.findFirst({
      where: {
        id: validatedJobId,
        organizationId: orgId,
      },
    });

    if (!job) {
      throw new NotFoundError("Job");
    }

    if (job.status !== JobStatus.SUBMITTED) {
      throw new InvalidStateError(
        `Only submitted jobs can be verified. Current status: ${job.status}`,
      );
    }

    // Verify and close the job
    await prisma.job.update({
      where: { id: validatedJobId },
      data: {
        status: JobStatus.CLOSED,
        closedAt: new Date(),
      },
    });

    await logAudit({
      action: "VERIFY_JOB",
      entity: "Job",
      entityId: validatedJobId,
    });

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
 */
export async function requestRework(jobId: string, reason: string, csrfToken: string): Promise<ActionResult> {
  try {
    const csrfError = await requireActionCsrf(csrfToken);
    if (csrfError) return csrfError;

    // Authorization check - only ops/admin can request rework
    await requireOpsOrAdmin();

    // Input validation
    const validatedJobId = validateCheckId(jobId);
    const validatedReason = validateReason(reason);

    const orgId = await getUserOrgId();

    // Fetch job - scoped to organization
    const job = await prisma.job.findFirst({
      where: {
        id: validatedJobId,
        organizationId: orgId,
      },
    });

    if (!job) {
      throw new NotFoundError("Job");
    }

    if (job.status !== JobStatus.SUBMITTED) {
      throw new InvalidStateError(
        `Only submitted jobs can be sent to rework. Current status: ${job.status}`,
      );
    }

    // Request rework and create a follow-up visit
    await prisma.$transaction([
      prisma.job.update({
        where: { id: validatedJobId },
        data: {
          status: JobStatus.REWORK,
          reworkReason: validatedReason,
        },
      }),
      prisma.visit.create({
        data: {
          jobId: validatedJobId,
          reason: `Nacharbeit: ${validatedReason}`,
        },
      }),
    ]);

    await logAudit({
      action: "REQUEST_REWORK",
      entity: "Job",
      entityId: validatedJobId,
      metadata: { reason: validatedReason },
    });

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