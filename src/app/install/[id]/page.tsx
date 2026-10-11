import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { EDITABLE_STATUSES, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { deActions, deInstaller, jobTypeLabelDe } from "@/lib/de";
import { isR2Configured } from "@/lib/storage";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { Card } from "@/components/ui/Card";
import { InstallerJob } from "@/features/installer/components/InstallerJob";
import { getServerOrgId, getServerUserId, requireServerInstallerOrAbove } from "@/lib/server-auth";

// Revalidate every 10 seconds (job detail needs to update quickly)
export const revalidate = 10;
export const dynamic = "force-dynamic";

export default async function InstallerJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orgId = await getServerOrgId();
  const userId = await getServerUserId();
  await requireServerInstallerOrAbove();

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
    <div className="mx-auto w-full max-w-md space-y-4 md:max-w-2xl lg:max-w-5xl" lang="de">
      <Link href="/install" className="inline-flex min-h-11 items-center rounded text-sm text-slate-500 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">← {deActions.allJobs}</Link>

      <Card>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold">{job.jobNumber}</h1>
          <StatusBadge status={job.status} lang="de" />
        </div>
        <p className="mt-1 text-sm text-slate-600">{jobTypeLabelDe(job.type)} · {job.building.street}, {job.building.postalCode} {job.building.city}</p>
        <p className="text-xs text-slate-500">{job.building.units} Wohneinheiten · {job.building.heatingType}</p>
      </Card>

      {job.status === "REWORK" && job.reworkReason && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span className="font-semibold">Nacharbeit erforderlich:</span> {job.reworkReason}
        </div>
      )}

      {locked ? (
        <div className="space-y-2">
          <p className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-500">
            Dieser Auftrag ist {job.status === "SUBMITTED" ? "zur Prüfung eingereicht" : "abgeschlossen"} und kann nicht bearbeitet werden.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">{deInstaller.detailHelp}</p>
          <InstallerJob
            jobId={job.id}
            locked={locked}
            initialChecks={initialChecks}
            storageAvailable={storageAvailable}
          />
        </div>
      )}
    </div>
  );
}
