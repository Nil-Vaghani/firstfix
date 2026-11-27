import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db";
import {
  TYPE_LABEL,
  buildCertificateStatement,
  checkPasses,
  checkProblem,
  fmtDate,
  fmtDateTime,
  formatCheckLabel,
  formatCityStateZip,
  formatReworkReason,
  formatVisitReason,
  type CheckLike,
} from "@/lib/domain";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { OpsJobActions } from "@/features/ops/components/OpsJobActions";
import { OpsPhotoThumbnail } from "@/features/ops/components/OpsPhotoThumbnail";
import { PrintButton } from "@/components/ui/PrintButton";
import { Card } from "@/components/ui/Card";
import { isR2Configured } from "@/lib/storage";
import { getServerOrgId, requireServerOpsOrAdmin } from "@/lib/server-auth";

// Revalidate every 30 seconds (job detail for ops)
export const revalidate = 30;
export const dynamic = "force-dynamic";

function photoEvidence(c: { photoId: string | null; photoStatus?: string | null; photoData: string | null }): string {
  if (c.photoId) {
    if (c.photoStatus === "CONFIRMED") return "Photo confirmed";
    if (c.photoStatus === "PENDING" || c.photoStatus === "UPLOADED") return "Photo upload pending";
    if (c.photoStatus === "FAILED") return "Photo upload failed";
    return "Photo incomplete";
  }
  if (c.photoData) return "Legacy placeholder (not verification evidence)";
  return "No photo";
}

export default async function OpsJobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireServerOpsOrAdmin();
  const orgId = await getServerOrgId();

  const job = await prisma.job.findFirst({
    where: { id, organizationId: orgId },
    include: {
      checks: { orderBy: { order: "asc" }, include: { photo: { select: { id: true, status: true } } } },
      visits: { orderBy: { date: "asc" } },
      building: true,
      subcontractor: true,
      organization: { select: { name: true } },
    },
  });
  if (!job) notFound();

  // Hydrate photo status (id/status only — never storage keys) so confirmed
  // photos still read as confirmed after reload.
  const checks = job.checks.map((c) => ({
    ...c,
    photoStatus: c.photo?.status ?? null,
  })) as unknown as CheckLike[];

  const verifyLog = await prisma.auditLog
    ?.findFirst?.({
      where: { organizationId: orgId, entity: "Job", entityId: job.id, action: "VERIFY_JOB" },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, email: true, role: true } } },
    })
    .catch(() => null);

  const verifierName = verifyLog?.user
    ? `${verifyLog.user.name ?? verifyLog.user.email} (${verifyLog.user.role})`
    : "Operations";
  const verifiedAt = verifyLog?.createdAt ?? job.closedAt ?? job.updatedAt;
  const generatedAt = fmtDateTime(new Date());
  const canPrint = job.status === "VERIFIED" || job.status === "CLOSED";
  const storageAvailable = isR2Configured();
  const certificateStatement = buildCertificateStatement({
    checks,
    status: job.status,
    recordedDate: job.submittedAt ?? job.scheduledDate,
    installerName: job.installerName,
    verifierName,
    verifiedAt,
  });

  return (
    <div className="space-y-6">
      {/* Dedicated Print Header */}
      <div className="print-only border-b-2 border-slate-800 pb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-xs font-bold tracking-wide text-slate-700">FirstFix · {TYPE_LABEL[job.type] ?? job.type} Protocol</div>
            <div className="mt-0.5 text-sm font-semibold text-black">{job.organization?.name ?? "FirstFix"}</div>
          </div>
          <div className="text-right text-xs text-slate-700">
            <div>Job date: {fmtDate(job.scheduledDate)}</div>
            <div>Status: {job.status}</div>
            {canPrint && <div>Verified: {fmtDateTime(verifiedAt)} ({verifierName})</div>}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          <div><span className="font-bold">Job Number:</span> {job.jobNumber}</div>
          <div><span className="font-bold">Type:</span> {TYPE_LABEL[job.type] ?? job.type}</div>
          <div className="col-span-2">
            <span className="font-bold">Address:</span> {job.building.street}, {formatCityStateZip(job.building.city, job.building.postalCode)} ({job.building.units} units)
          </div>
          <div><span className="font-bold">Subcontractor:</span> {job.subcontractor.name}</div>
          <div><span className="font-bold">Installer:</span> {job.installerName}</div>
        </div>
      </div>

      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500">
        <Link href="/ops" className="font-medium hover:text-slate-900 transition-colors">
          Operations
        </Link>
        <span className="text-muted" aria-hidden="true">/</span>
        <span className="font-semibold text-slate-900" aria-current="page">
          {job.jobNumber}
        </span>
      </nav>

      <div className="no-print rounded-2xl border border-border-hairline bg-surface p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">{job.jobNumber}</h1>
            <StatusBadge status={job.status} />
          </div>
          <div className="flex items-center gap-3">
            <PrintButton
              label="Export / Print Protocol"
              disabled={!canPrint}
              disabledReason="Available once job is verified"
            />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              {TYPE_LABEL[job.type] ?? job.type}
            </span>
          </div>
        </div>
        <p className="mt-2 text-sm font-semibold text-slate-800">
          {job.building.street}, {formatCityStateZip(job.building.city, job.building.postalCode)} · <span className="font-normal text-slate-500">{job.building.units} units</span>
        </p>
        <dl className="mt-4 grid gap-x-8 gap-y-2 border-t border-slate-100 pt-3 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <dt className="shrink-0 text-xs font-bold uppercase tracking-wider text-body">Subcontractor:</dt>
            <dd className="font-medium text-ink">{job.subcontractor.name} ({job.subcontractor.region})</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="shrink-0 text-xs font-bold uppercase tracking-wider text-body">Installer:</dt>
            <dd className="font-medium text-ink">{job.installerName}</dd>
          </div>
        </dl>
      </div>

      {job.visits.length > 1 && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50/70 p-4 text-sm text-rose-900 shadow-2xs">
          <span className="mt-0.5 shrink-0 rounded-full bg-rose-200 p-1 text-rose-700" aria-hidden="true">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div>
            <span className="font-bold">Rework History:</span> This job required{" "}
            <span className="font-bold">{job.visits.length} visits</span> — {job.visits.length - 1} avoidable return trip(s).
            {job.reworkReason ? <> Last reason: <span className="font-semibold text-rose-950">&ldquo;{formatReworkReason(job.reworkReason)}&rdquo;</span></> : null}
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <section aria-label="Verification checklist" className="md:col-span-2 print:col-span-3">
          <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">Verification Checklist</h2>
          <div className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.03)]">
            <ul className="divide-y divide-slate-100">
              {checks.map((c) => {
                const pass = checkPasses(c);
                const problem = checkProblem(c);
                const isFailureOrOutOfRange =
                  Boolean(problem?.startsWith("Out of range")) || problem === "Photo upload failed";
                return (
                  <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/60">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 tracking-tight">
                        {formatCheckLabel(c)} {c.required && <span className="ml-1 text-xs font-medium text-body">· Required</span>}
                      </div>
                      <div className="mt-1 text-sm text-body">
                        {c.type === "READING" && (
                          <>
                            Reading:{" "}
                            <span
                              className={`font-bold tabular-nums ${
                                pass ? "text-ink" : c.valueText != null ? "text-rework-rose" : "text-body"
                              }`}
                            >
                              {c.valueText ?? "—"} {c.unit}
                            </span>{" "}
                            <span className="text-xs text-body tabular-nums">
                              (target range {c.expectedMin}–{c.expectedMax} {c.unit})
                            </span>
                          </>
                        )}
                        {c.type === "PHOTO" && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                            <OpsPhotoThumbnail
                              photoId={c.photoId}
                              photoStatus={c.photoStatus}
                              storageAvailable={storageAvailable}
                              alt={formatCheckLabel(c)}
                            />
                            <span
                              className={
                                pass
                                  ? "text-pass-green font-medium"
                                  : c.photoStatus === "FAILED"
                                    ? "text-rework-rose font-medium"
                                    : "text-review-amber font-medium"
                              }
                            >
                              {photoEvidence(c)}
                            </span>
                          </div>
                        )}
                        {c.type === "BOOLEAN" && <span className="font-medium">{c.valueText === "true" ? "Confirmed on-site" : "Not confirmed"}</span>}
                      </div>
                    </div>
                    {pass ? (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-pass-green ring-1 ring-inset ring-success-border">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Pass
                      </span>
                    ) : (
                      <span
                        className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          isFailureOrOutOfRange
                            ? "bg-danger-bg text-rework-rose ring-danger-border"
                            : "bg-warning-bg text-review-amber ring-warning-border"
                        }`}
                      >
                        {problem}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <div className="no-print space-y-6">
          <section aria-label="Review">
            <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">Quality Review</h2>
            <Card className="shadow-[0_1px_2px_0_rgba(15,23,42,0.03)]">
              <OpsJobActions jobId={job.id} status={job.status} />
            </Card>
          </section>
          <section aria-label="Visit history">
            <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">Visit History</h2>
            <ol className="space-y-2">
              {job.visits.map((v, i) => (
                <li key={v.id} className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 text-sm shadow-[0_1px_2px_0_rgba(15,23,42,0.03)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">Visit {i + 1}</span>
                    <span className="text-xs font-medium tabular-nums text-body">{fmtDate(v.date)}</span>
                  </div>
                  <div className={`mt-1 text-xs font-medium ${i > 0 ? "text-rose-700" : "text-slate-600"}`}>{formatVisitReason(v.reason)}</div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {/* Official Sign-Off Certificate Block (Print Only) */}
      <div className="print-only break-inside-avoid mt-10 border-t-2 border-slate-800 pt-6">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">
          Statement of verification
        </h3>
        {certificateStatement ? (
          <p className="mt-1 text-xs text-slate-700">{certificateStatement}</p>
        ) : (
          <p className="mt-1 text-xs text-slate-700">
            Protocol record — verification pending completion of all required checks.
          </p>
        )}
        <div className="mt-12 grid grid-cols-2 gap-16">
          <div className="border-t border-slate-700 pt-2 text-xs">
            <div className="font-bold text-slate-900">{job.installerName} · {job.subcontractor.name}</div>
            <div className="text-slate-500">Lead Technician / Authorized Installer Signature &amp; Date</div>
          </div>
          <div className="border-t border-slate-700 pt-2 text-xs">
            <div className="font-bold text-slate-900">Client / Facility Signatory</div>
            <div className="text-slate-500">Customer Acceptance Signature &amp; Date</div>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-slate-300 pt-2 text-xs text-slate-600">
          <span>Job reference: {job.jobNumber}</span>
          <span>Generated: {generatedAt}</span>
        </div>
      </div>
    </div>
  );
}
