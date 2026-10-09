import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { TYPE_LABEL, checkPasses, checkProblem, type CheckLike } from "@/lib/domain";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { OpsJobActions } from "@/features/ops/components/OpsJobActions";
import { getServerOrgId, requireServerOpsOrAdmin } from "@/lib/server-auth";

// Revalidate every 30 seconds (job detail for ops)
export const revalidate = 30;
export const dynamic = "force-dynamic";

export default async function OpsJobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orgId = await getServerOrgId();
  await requireServerOpsOrAdmin();

  const job = await prisma.job.findFirst({
    where: { id, organizationId: orgId },
    include: { checks: { orderBy: { order: "asc" } }, visits: { orderBy: { date: "asc" } }, building: true, subcontractor: true },
  });
  if (!job) notFound();

  const dateFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <div className="space-y-6">
      <Link href="/ops" className="text-sm text-slate-500 hover:underline">← Back to dashboard</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{job.jobNumber}</h1>
            <StatusBadge status={job.status} />
          </div>
          <p className="mt-1 text-slate-600">
            {TYPE_LABEL[job.type] ?? job.type} · {job.building.street}, {job.building.postalCode} {job.building.city} · {job.building.units} units
          </p>
          <p className="text-sm text-slate-500">{job.subcontractor.name} ({job.subcontractor.region}) · Installer: {job.installerName}</p>
        </div>
      </div>

      {job.visits.length > 1 && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          ⚠ This job required <span className="font-semibold">{job.visits.length} visits</span> — {job.visits.length - 1} avoidable return trip(s).
          {job.reworkReason ? <> Last reason: <span className="font-medium">{job.reworkReason}</span></> : null}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <section className="md:col-span-2">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Verification checklist</h2>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <ul className="divide-y divide-slate-100">
              {job.checks.map((c) => {
                const pass = checkPasses(c as unknown as CheckLike);
                const problem = checkProblem(c as unknown as CheckLike);
                return (
                  <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div>
                      <div className="font-medium text-slate-800">
                        {c.label} {c.required && <span className="text-xs text-slate-400">(required)</span>}
                      </div>
                      <div className="text-xs text-slate-500">
                        {c.type === "READING" && <>Reading: {c.valueText ?? "—"} {c.unit} (range {c.expectedMin}–{c.expectedMax})</>}
                        {c.type === "PHOTO" && <>{c.photoData ? "Photo attached" : "No photo"}</>}
                        {c.type === "BOOLEAN" && <>{c.valueText === "true" ? "Confirmed" : "Not confirmed"}</>}
                      </div>
                    </div>
                    {pass ? (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">✓ pass</span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">{problem}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Review</h2>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <OpsJobActions jobId={job.id} status={job.status} />
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Visit history</h2>
            <ol className="space-y-2">
              {job.visits.map((v, i) => (
                <li key={v.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Visit {i + 1}</span>
                    <span className="text-xs text-slate-500">{dateFmt.format(v.date)}</span>
                  </div>
                  <div className={i > 0 ? "text-rose-700" : "text-slate-600"}>{v.reason}</div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}