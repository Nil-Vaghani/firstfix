import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { TYPE_LABEL, checkPasses, checkProblem, type CheckLike } from "@/lib/domain";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { OpsJobActions } from "@/features/ops/components/OpsJobActions";
import { Card } from "@/components/ui/Card";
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
  const orgId = await getServerOrgId();
  await requireServerOpsOrAdmin();

  const job = await prisma.job.findFirst({
    where: { id, organizationId: orgId },
    include: {
      checks: { orderBy: { order: "asc" }, include: { photo: { select: { id: true, status: true } } } },
      visits: { orderBy: { date: "asc" } },
      building: true,
      subcontractor: true,
    },
  });
  if (!job) notFound();

  // Hydrate photo status (id/status only — never storage keys) so confirmed
  // photos still read as confirmed after reload.
  const checks = job.checks.map((c) => ({
    ...c,
    photoStatus: c.photo?.status ?? null,
  })) as unknown as CheckLike[];

  const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <div className="space-y-6">
      <Link href="/ops" className="inline-flex min-h-10 items-center rounded text-sm text-slate-500 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">← Back to dashboard</Link>

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{job.jobNumber}</h1>
          <StatusBadge status={job.status} />
        </div>
        <p className="mt-2 text-slate-600">
          {TYPE_LABEL[job.type] ?? job.type} · {job.building.street}, {job.building.postalCode} {job.building.city} · {job.building.units} units
        </p>
        <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
          <div className="flex gap-2">
            <dt className="shrink-0 font-medium text-slate-500">Subcontractor</dt>
            <dd className="text-slate-800">{job.subcontractor.name} ({job.subcontractor.region})</dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 font-medium text-slate-500">Installer</dt>
            <dd className="text-slate-800">{job.installerName}</dd>
          </div>
        </dl>
      </Card>

      {job.visits.length > 1 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm">
          <span className="font-semibold">Rework history.</span> This job required{" "}
          <span className="font-semibold">{job.visits.length} visits</span> — {job.visits.length - 1} avoidable return trip(s).
          {job.reworkReason ? <> Last reason: <span className="font-medium">{job.reworkReason}</span></> : null}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <section aria-label="Verification checklist" className="md:col-span-2">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Verification checklist</h2>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <ul className="divide-y divide-slate-100">
              {checks.map((c) => {
                const pass = checkPasses(c);
                const problem = checkProblem(c);
                return (
                  <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800">
                        {c.label} {c.required && <span className="ml-1 text-xs font-medium text-slate-500">· required</span>}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {c.type === "READING" && <>Reading: <span className="font-medium tabular-nums">{c.valueText ?? "—"} {c.unit}</span> <span className="text-slate-500">(range {c.expectedMin}–{c.expectedMax})</span></>}
                        {c.type === "PHOTO" && <>{photoEvidence(c)}</>}
                        {c.type === "BOOLEAN" && <>{c.valueText === "true" ? "Confirmed" : "Not confirmed"}</>}
                      </div>
                    </div>
                    {pass ? (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">✓ pass</span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-200">{problem}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <div className="space-y-6">
          <section aria-label="Review">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Review</h2>
            <Card>
              <OpsJobActions jobId={job.id} status={job.status} />
            </Card>
          </section>
          <section aria-label="Visit history">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Visit history</h2>
            <ol className="space-y-2">
              {job.visits.map((v, i) => (
                <li key={v.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">Visit {i + 1}</span>
                    <span className="text-xs tabular-nums text-slate-500">{dateFmt.format(v.date)}</span>
                  </div>
                  <div className={i > 0 ? "text-rose-700" : "text-slate-600"}>{v.reason}</div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
