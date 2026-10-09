import Link from "next/link";
import { prisma } from "@/lib/db";
import {
  metrics,
  scorecards,
  topReworkDriver,
  fmtPct,
  fmtEur,
  TYPE_LABEL,
  type JobLike,
} from "@/lib/domain";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { ReworkChart } from "@/features/ops/components/ReworkChart";
import { requireServerOpsOrAdmin, getServerOrgId } from "@/lib/server-auth";

// Revalidate every 60 seconds (ops dashboard can show slightly stale data)
export const revalidate = 60;
export const dynamic = "force-dynamic";

export default async function OpsDashboard() {
  const orgId = await getServerOrgId();
  await requireServerOpsOrAdmin();

  const jobs = await prisma.job.findMany({
    where: { organizationId: orgId },
    include: { checks: true, visits: true, building: true, subcontractor: true },
    orderBy: { scheduledDate: "desc" },
  });
  const m = metrics(jobs as unknown as JobLike[]);
  const cards = scorecards(jobs as unknown as JobLike[]);
  const subById = new Map(jobs.map((j) => [j.subcontractorId, j.subcontractor]));
  const driver = topReworkDriver(jobs as unknown as JobLike[]);
  const driverName = driver ? subById.get(driver.subcontractorId)?.name : null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Operations dashboard</h1>
        <p className="text-sm text-slate-500">Field-install quality across the rollout — live.</p>
      </div>

      {driver && driverName && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <span className="mt-0.5 shrink-0 rounded-md bg-amber-200 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-800">Insight</span>
          <p className="text-sm text-amber-900">
            <span className="font-semibold">{driverName}</span> is driving{" "}
            <span className="font-semibold">{fmtPct(driver.costShare)}</span> of your rework cost
            ({fmtEur(driver.costEur)} across {driver.reworkVisits} return visit{driver.reworkVisits === 1 ? "" : "s"})
            at a {fmtPct(driver.firstTimeFixRate)} first-time-fix rate.
            <span className="text-amber-700"> Tighten this partner first.</span>
          </p>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-4">
        <Kpi label="First-time-fix rate" value={fmtPct(m.firstTimeFixRate)} sub={`${m.firstTimeFix}/${m.finishedJobs} finished`} good />
        <Kpi label="Repeat visits" value={String(m.reworkVisits)} sub="Mehrfachanfahrten" bad={m.reworkVisits > 0} />
        <Kpi label="Est. rework cost" value={fmtEur(m.estReworkCostEur)} sub="@ €280 / return trip" bad={m.estReworkCostEur > 0} />
        <Kpi label="Projected / 1,000 units" value={fmtEur(m.reworkCostPer1000Units)} sub="rework at current rate" bad={m.reworkCostPer1000Units > 0} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Where the rework cost sits</h2>
        <ReworkChart
          rows={cards.map((c) => ({
            name: subById.get(c.subcontractorId)?.name ?? "—",
            reworkVisits: c.reworkVisits,
            firstTimeFixRate: c.firstTimeFixRate,
            finished: c.finished,
          }))}
        />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Subcontractor scorecards</h2>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Subcontractor</th>
                <th className="px-4 py-2">Region</th>
                <th className="px-4 py-2">Jobs</th>
                <th className="px-4 py-2">First-time-fix</th>
                <th className="px-4 py-2">Repeat visits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cards
                .sort((a, b) => a.firstTimeFixRate - b.firstTimeFixRate)
                .map((c) => {
                  const sub = subById.get(c.subcontractorId);
                  const weak = c.firstTimeFixRate < 0.6 && c.finished > 0;
                  return (
                    <tr key={c.subcontractorId} className={weak ? "bg-rose-50/40" : ""}>
                      <td className="px-4 py-2 font-medium">{sub?.name}</td>
                      <td className="px-4 py-2 text-slate-500">{sub?.region}</td>
                      <td className="px-4 py-2">{c.totalJobs}</td>
                      <td className="px-4 py-2">
                        <span className={`font-semibold ${weak ? "text-rose-600" : "text-emerald-600"}`}>
                          {c.finished ? fmtPct(c.firstTimeFixRate) : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        {c.reworkVisits > 0 ? <span className="font-medium text-rose-600">{c.reworkVisits}</span> : <span className="text-slate-400">0</span>}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">All jobs</h2>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Job</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Building</th>
                <th className="px-4 py-2">Subcontractor</th>
                <th className="px-4 py-2">Visits</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <tr key={j.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2">
                    <Link href={`/ops/jobs/${j.id}`} className="font-medium text-emerald-700 hover:underline">
                      {j.jobNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-slate-600">{TYPE_LABEL[j.type] ?? j.type}</td>
                  <td className="px-4 py-2 text-slate-600">{j.building.street}, {j.building.city}</td>
                  <td className="px-4 py-2 text-slate-600">{j.subcontractor.name}</td>
                  <td className="px-4 py-2">
                    <span className={j.visits.length > 1 ? "font-semibold text-rose-600" : "text-slate-600"}>{j.visits.length}</span>
                  </td>
                  <td className="px-4 py-2"><StatusBadge status={j.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Kpi({ label, value, sub, good, bad }: { label: string; value: string; sub: string; good?: boolean; bad?: boolean }) {
  const text = bad ? "text-rose-600" : good ? "text-emerald-600" : "text-slate-900";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${text}`}>{value}</div>
      <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
    </div>
  );
}