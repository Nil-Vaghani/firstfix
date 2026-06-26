"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { EDITABLE_STATUSES, gateState, type CheckLike } from "@/lib/domain";

// Installer updates one check (mark done / enter reading / attach photo).
export async function updateCheck(
  checkId: string,
  patch: { done?: boolean; valueText?: string | null; photoData?: string | null },
) {
  const check = await prisma.checkItem.findUnique({ where: { id: checkId }, include: { job: true } });
  if (!check) throw new Error("Check not found");
  if (!EDITABLE_STATUSES.includes(check.job.status)) throw new Error("Job is locked");

  await prisma.checkItem.update({ where: { id: checkId }, data: patch });

  // First edit moves the job from ASSIGNED to IN_PROGRESS.
  if (check.job.status === "ASSIGNED") {
    await prisma.job.update({ where: { id: check.jobId }, data: { status: "IN_PROGRESS" } });
  }
  revalidatePath(`/install/${check.jobId}`);
  revalidatePath("/install");
}

// Installer submits the job — the verification gate is enforced server-side.
export async function submitJob(jobId: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { checks: true } });
  if (!job) throw new Error("Job not found");
  if (!EDITABLE_STATUSES.includes(job.status)) throw new Error("Job is not open for submission");

  const gate = gateState(job.checks as unknown as CheckLike[]);
  if (!gate.canSubmit) {
    return { ok: false as const, error: `Gate not satisfied: ${gate.blocking.length} required item(s) failing.` };
  }
  await prisma.job.update({ where: { id: jobId }, data: { status: "SUBMITTED", submittedAt: new Date() } });
  revalidatePath(`/install/${jobId}`);
  revalidatePath("/install");
  revalidatePath("/ops");
  return { ok: true as const };
}

// Ops verifies a submitted job and closes it.
export async function verifyJob(jobId: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error("Job not found");
  if (job.status !== "SUBMITTED") throw new Error("Only submitted jobs can be verified");
  await prisma.job.update({ where: { id: jobId }, data: { status: "CLOSED", closedAt: new Date() } });
  revalidatePath(`/ops/jobs/${jobId}`);
  revalidatePath("/ops");
}

// Ops rejects a submitted job — this schedules a return visit (a Mehrfachanfahrt).
export async function requestRework(jobId: string, reason: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error("Job not found");
  if (job.status !== "SUBMITTED") throw new Error("Only submitted jobs can be sent to rework");
  await prisma.$transaction([
    prisma.job.update({
      where: { id: jobId },
      data: { status: "REWORK", reworkReason: reason || "Mängel bei der Abnahme" },
    }),
    prisma.visit.create({
      data: { jobId, reason: `Nacharbeit: ${reason || "Mängel"}` },
    }),
  ]);
  revalidatePath(`/ops/jobs/${jobId}`);
  revalidatePath("/ops");
  revalidatePath("/install");
}
