import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/db";
import {
  EDITABLE_STATUSES,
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
    },
  });
  if (!job) notFound();

  // Hydrate confirmed-photo state so it survives reload.
  const initialChecks = job.checks.map((c) => ({
    ...c,
    photoStatus: c.photo?.status ?? null,
  })) as unknown as CheckLike[];

  const locked = !EDITABLE_STATUSES.includes(job.status as JobStatus);
  // Server-side capability flag only — no storage is contacted or activated.
  const storageAvailable = isR2Configured();

  return (
    <div className="mx-auto w-full max-w-md space-y-4 md:max-w-2xl lg:max-w-5xl" lang="en">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-500">
        <Link href="/install" className="font-medium hover:text-slate-900 transition-colors">
          {deActions.allJobs}
        </Link>
        <span className="text-slate-300" aria-hidden="true">/</span>
        <span className="font-semibold text-slate-900" aria-current="page">
          {job.jobNumber}
        </span>
      </nav>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{job.jobNumber}</h1>
            <StatusBadge status={job.status} lang="en" />
          </div>
          <div className="flex items-center gap-2">
            <PrintButton label="Export / Print Protocol" />
            <span className="text-xs font-medium text-slate-500">{jobTypeLabelDe(job.type)}</span>
          </div>
        </div>
        <p className="mt-2 text-sm text-slate-700 font-medium">
          {job.building.street}, {job.building.postalCode} {job.building.city}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>{job.building.units} units</span>
          <span>·</span>
          <span>{formatHeatingType(job.building.heatingType)}</span>
        </div>
      </Card>

      {job.status === "REWORK" && job.reworkReason && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 shadow-2xs">
          <span className="mt-0.5 shrink-0 rounded-full bg-rose-200 p-1 text-rose-700" aria-hidden="true">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div>
            <p className="font-bold text-rose-900">Rework Required</p>
            <p className="mt-0.5 text-rose-800">{formatReworkReason(job.reworkReason)}</p>
          </div>
        </div>
      )}

      {locked && (
        <div className="no-print space-y-2">
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-2xs">
            This job is <span className="font-semibold text-slate-800">{job.status === "SUBMITTED" ? "awaiting review" : "closed"}</span> and cannot be edited.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {!locked && <p className="text-xs text-slate-500">{deInstaller.detailHelp}</p>}
        <InstallerJob
          jobId={job.id}
          locked={locked}
          initialChecks={initialChecks}
          storageAvailable={storageAvailable}
        />
      </div>

      {/* Official Sign-Off Certificate Block (Print Only) */}
      <div className="print-only mt-10 border-t-2 border-slate-800 pt-6">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">
          Final Acceptance &amp; Quality Protocol (Commissioning Certificate)
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          The quality checks, tightness testing, and hydraulic calibration have been executed and verified in accordance with manufacturer technical specifications and industry standards.
        </p>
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
      </div>
    </div>
  );
}
