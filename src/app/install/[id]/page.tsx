import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { EDITABLE_STATUSES, TYPE_LABEL, type CheckLike } from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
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
    include: { checks: { orderBy: { order: "asc" } }, building: true },
  });
  if (!job) notFound();

  const locked = !EDITABLE_STATUSES.includes(job.status as JobStatus);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Link href="/install" className="text-sm text-slate-500 hover:underline">← Alle Aufträge</Link>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">{job.jobNumber}</h1>
          <StatusBadge status={job.status} />
        </div>
        <p className="mt-1 text-sm text-slate-600">{TYPE_LABEL[job.type]} · {job.building.street}, {job.building.postalCode} {job.building.city}</p>
        <p className="text-xs text-slate-500">{job.building.units} Wohneinheiten · {job.building.heatingType}</p>
      </div>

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
        <InstallerJob
          jobId={job.id}
          locked={locked}
          initialChecks={job.checks as unknown as CheckLike[]}
        />
      )}
    </div>
  );
}