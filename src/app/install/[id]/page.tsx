import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/db";
import {
  EDITABLE_STATUSES,
  buildCertificateStatement,
  fmtDate,
  fmtDateTime,
  formatCityStateZip,
  formatHeatingType,
  formatReworkReason,
  type CheckLike,
} from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { deActions, deInstaller, jobTypeLabelDe } from "@/lib/de";
import { isR2Configured } from "@/lib/storage";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { Card } from "@/components/ui/Card";
import { PrintButton } from "@/components/ui/PrintButton";
import { InstallerJob } from "@/features/installer/components/InstallerJob";
import { getServerOrgId, getServerUserId, requireServerInstallerOrAbove } from "@/lib/server-auth";

// Revalidate every 10 seconds (job detail needs to update quickly)
export const revalidate = 10;
export const dynamic = "force-dynamic";

export default async function InstallerJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireServerInstallerOrAbove();
  const orgId = await getServerOrgId();
  const userId = await getServerUserId();

  // Get current user's name for assignment check
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });

  if (!user?.name) {
    notFound();
  }

  const job = await prisma.job.findFirst({
    where: {
      id,
      organizationId: orgId,
      installerName: user.name,
    },
    // Photo relation carries only id/status for gate + preview state —
    // storage object keys never leave the server (view URLs are minted
    // per-request via /api/photos/view).
    include: {
      checks: { orderBy: { order: "asc" }, include: { photo: { select: { id: true, status: true } } } },
      building: true,
      organization: { select: { name: true } },
    },
  });
  if (!job) notFound();

  // Hydrate confirmed-photo state so it survives reload.
  const initialChecks = job.checks.map((c) => ({
    ...c,
    photoStatus: c.photo?.status ?? null,
  })) as unknown as CheckLike[];

  const locked = !EDITABLE_STATUSES.includes(job.status as JobStatus);
  const canPrint = job.status === "VERIFIED" || job.status === "CLOSED";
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
  const certificateStatement = buildCertificateStatement({
    checks: initialChecks,
    status: job.status,
    recordedDate: job.submittedAt ?? job.scheduledDate,
    installerName: user.name,
    verifierName,
    verifiedAt,
  });
  // Server-side capability flag only — no storage is contacted or activated.
  const storageAvailable = isR2Configured();

  return (
    <div className="mx-auto w-full max-w-md space-y-4 md:max-w-2xl lg:max-w-5xl" lang="en">
      {/* Dedicated Print Header */}
      <div className="print-only border-b-2 border-slate-800 pb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-xs font-bold tracking-wide text-slate-700">FirstFix · Commissioning &amp; Quality Protocol</div>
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
          <div><span className="font-bold">Type:</span> {jobTypeLabelDe(job.type)}</div>
          <div className="col-span-2">
            <span className="font-bold">Address:</span> {job.building.street}, {formatCityStateZip(job.building.city, job.building.postalCode)} ({job.building.units} units)
          </div>
          <div><span className="font-bold">Installer:</span> {user.name}</div>
        </div>
      </div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-body">
        <Link href="/install" className="inline-flex min-h-11 items-center font-semibold text-brand-navy hover:underline">
          {deActions.allJobs}
        </Link>
        <span className="text-muted" aria-hidden="true">/</span>
        <span className="font-mono font-semibold text-ink" aria-current="page">
          {job.jobNumber}
        </span>
      </nav>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {jobTypeLabelDe(job.type)} · {job.building.street}, {formatCityStateZip(job.building.city, job.building.postalCode)}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-body">
              <span className="font-mono font-medium">{job.jobNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{job.building.units} units</span>
              <span aria-hidden="true">·</span>
              <span>{formatHeatingType(job.building.heatingType)}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={job.status} lang="en" />
            <PrintButton
              label="Export / Print Protocol"
              disabled={!canPrint}
              disabledReason="Available once job is verified"
            />
          </div>
        </div>
      </Card>

      {job.status === "REWORK" && job.reworkReason && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger-border bg-danger-bg p-4 text-sm text-rework-rose">
          <span className="mt-0.5 shrink-0 rounded-full bg-rose-200 p-1 text-rework-rose" aria-hidden="true">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div>
            <p className="font-bold text-rework-rose">Rework Required</p>
            <p className="mt-0.5 text-rework-rose">{formatReworkReason(job.reworkReason)}</p>
          </div>
        </div>
      )}

      {locked && (
        <div className="no-print space-y-2">
          <p className="rounded-xl border border-border-hairline bg-surface p-4 text-sm text-body">
            This job is <span className="font-semibold text-ink">{job.status === "SUBMITTED" ? "awaiting review" : "closed"}</span> and cannot be edited.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {!locked && <p className="text-sm text-body">{deInstaller.detailHelp}</p>}
        <InstallerJob
          jobId={job.id}
          locked={locked}
          initialChecks={initialChecks}
          storageAvailable={storageAvailable}
        />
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
            <div className="font-bold text-slate-900">{user.name}</div>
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
