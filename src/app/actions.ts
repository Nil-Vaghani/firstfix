"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { EDITABLE_STATUSES, gateState, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { requireInstallerOrAdmin, requireAdmin } from "@/lib/auth";
import { validateCheckId, validateCheckPatch, validateReason } from "@/lib/validation";
import { NotFoundError, InvalidStateError, AppError, errorResult, successResult, type ActionResult } from "@/lib/errors";
import { reportError } from "@/lib/monitoring";

/**
 * Installer updates one check (mark done / enter reading / attach photo).
 * Validates input, ensures job is editable, then updates the check.
 * If this is the first edit, moves job from ASSIGNED to IN_PROGRESS.
 */
export async function updateCheck(
  checkId: string,
  patch: { done?: boolean; valueText?: string | null; photoData?: string | null },
): Promise<ActionResult> {
  try {
    // Authorization
    requireInstallerOrAdmin();

    // Input validation
    const validatedCheckId = validateCheckId(checkId);
    const validatedPatch = validateCheckPatch(patch);

    // Fetch check with job
    const check = await prisma.checkItem.findUnique({
      where: { id: validatedCheckId },
      include: { job: true },
    });

    if (!check) {
      throw new NotFoundError("Check");
    }

    if (!EDITABLE_STATUSES.includes(check.job.status as JobStatus)) {
      throw new InvalidStateError("Job is locked and cannot be edited");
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
export async function submitJob(jobId: string): Promise<ActionResult> {
  try {
    // Authorization
    requireInstallerOrAdmin();

    // Input validation
    const validatedJobId = validateCheckId(jobId); // Reuse jobId validator

    // Fetch job with checks
    const job = await prisma.job.findUnique({
      where: { id: validatedJobId },
      include: { checks: true },
    });

    if (!job) {
      throw new NotFoundError("Job");
    }

    if (!EDITABLE_STATUSES.includes(job.status as JobStatus)) {
      throw new InvalidStateError("Job is not open for submission");
    }

    // Check verification gate
    const gate = gateState(job.checks as unknown as CheckLike[]);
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
 * Only admin users can verify jobs.
 */
export async function verifyJob(jobId: string): Promise<ActionResult> {
  try {
    // Authorization check - only admins can verify
    requireAdmin();

    // Input validation
    const validatedJobId = validateCheckId(jobId);

    // Fetch job
    const job = await prisma.job.findUnique({
      where: { id: validatedJobId },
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
 * Only admin users can request rework.
 */
export async function requestRework(jobId: string, reason: string): Promise<ActionResult> {
  try {
    // Authorization check - only admins can request rework
    requireAdmin();

    // Input validation
    const validatedJobId = validateCheckId(jobId);
    const validatedReason = validateReason(reason);

    // Fetch job
    const job = await prisma.job.findUnique({
      where: { id: validatedJobId },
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
