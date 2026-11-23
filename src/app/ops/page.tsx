import { prisma } from "@/lib/db";
import { AlertTriangle } from "lucide-react";
import {
  metrics,
  scorecards,
  topReworkDriver,
  fmtPct,
  fmtUsd,
  type JobLike,
} from "@/lib/domain";
import { ReworkChart } from "@/features/ops/components/ReworkChart";
import { CreateJobModal } from "@/features/ops/components/CreateJobModal";
import { CreateSubcontractorModal } from "@/features/ops/components/CreateSubcontractorModal";
import { OpsJobsTable } from "@/features/ops/components/OpsJobsTable";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireServerOpsOrAdmin, getServerOrgId } from "@/lib/server-auth";

// Revalidate every 60 seconds (ops dashboard can show slightly stale data)
export const revalidate = 60;
export const dynamic = "force-dynamic";

export default async function OpsDashboard(props: {
  searchParams?: Promise<{ expand?: string }>;
}) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  await requireServerOpsOrAdmin();
  const orgId = await getServerOrgId();

  const [jobs, subcontractors, installers] = await Promise.all([
    prisma.job.findMany({
      where: { organizationId: orgId },
      include: {
        checks: {
          include: {
            photo: { select: { id: true, status: true } },
          },
        },
        visits: true,
        building: true,
        subcontractor: true,
      },
      orderBy: { scheduledDate: "desc" },
    }),
    prisma.subcontractor.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, region: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { organizationId: orgId, role: "INSTALLER", status: "ACTIVE" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const mappedJobs = jobs.map((j) => ({
    ...j,
    checks: j.checks.map((c) => ({
      ...c,
      photoStatus: c.photo?.status ?? null,
    })),
  }));

  const m = metrics(mappedJobs as unknown as JobLike[]);
  const cards = scorecards(mappedJobs as unknown as JobLike[]);
  const ranked = [...cards].sort((a, b) => a.firstTimeFixRate - b.firstTimeFixRate);
  const subById = new Map(subcontractors.map((s) => [s.id, s]));
  const driver = topReworkDriver(mappedJobs as unknown as JobLike[]);
  const driverName = driver ? subById.get(driver.subcontractorId)?.name : null;

  const ftfWeak = m.finishedJobs > 0 && m.firstTimeFixRate < 0.6;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Heat-Pump Rollout Quality</span>
            <span>·</span>
            <span>Active Installation Portfolio</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Operations Dashboard</h1>
          <p className="mt-0.5 text-sm text-slate-500">First-time-fix performance, callback costs, and partner contractor scorecards.</p>
        </div>
        <CreateJobModal
          subcontractors={subcontractors}
          installers={installers.map((i) => ({ id: i.id, name: i.name ?? "Unnamed Installer" }))}
        />
      </div>

      {driver && driverName && (
        <div className="flex items-start gap-3.5 rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-sm text-amber-950 shadow-2xs">
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-amber-200 text-amber-900">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div className="flex-1">
            <div className="font-semibold text-slate-900">
              Primary Rework Driver: {driverName}
            </div>
            <p className="mt-1 text-xs text-amber-900 leading-relaxed">
              Responsible for <span className="font-semibold text-slate-900">{fmtPct(driver.costShare)}</span> of total rework costs ({fmtUsd(driver.costUsd)} across {driver.reworkVisits} repeat visit{driver.reworkVisits === 1 ? "" : "s"}) with a <span className="font-semibold text-slate-900">{fmtPct(driver.firstTimeFixRate)}</span> first-time-fix rate. Recommended action: schedule a technical audit on this partner contractor.
            </p>
          </div>
        </div>
      )}

      <section aria-label="Key metrics" className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <Card className="interactive-card relative overflow-hidden border-l-4 border-l-emerald-600 bg-gradient-to-br from-white via-white to-emerald-50/30 p-5 shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">First-time-fix rate</span>
              <span className="inline-flex items-center rounded-full bg-emerald-100/80 px-2 py-0.5 text-[10px] font-bold text-emerald-800">Target &gt; 90%</span>
            </div>
            <div className={`mt-2 text-4xl font-black tracking-tight tabular-nums ${ftfWeak ? "text-rose-600" : "text-emerald-600"}`}>{fmtPct(m.firstTimeFixRate)}</div>
            <div className="mt-1.5 text-xs text-slate-500 font-medium">{m.firstTimeFix} of {m.finishedJobs} finished jobs fixed first time</div>
          </Card>
          <Kpi label="Repeat visits" value={String(m.reworkVisits)} sub="Avoidable return trips" bad={m.reworkVisits > 0} />
          <Kpi label="Est. rework cost" value={fmtUsd(m.estReworkCostUsd)} sub="@ $280 loaded cost / visit" bad={m.estReworkCostUsd > 0} />
          <Kpi label="Projected / 1,000 units" value={fmtUsd(m.reworkCostPer1000Units)} sub="Rework cost at current pace" bad={m.reworkCostPer1000Units > 0} />
        </div>
      </section>

      <section aria-label="Rework cost by subcontractor">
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

      <section aria-label="Subcontractor scorecards">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Subcontractor scorecards</h2>
          <CreateSubcontractorModal />
        </div>
        {ranked.length === 0 ? (
          <EmptyState
            title="No scorecards yet"
            description="Subcontractor rankings will appear here once jobs exist for your organization."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.03)]">
            <table className="w-full min-w-[620px] text-sm">
              <thead className="bg-slate-50/90 text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Subcontractor</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Region</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Jobs</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">First-Time-Fix</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Repeat Visits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ranked.map((c) => {
                  const sub = subById.get(c.subcontractorId);
                  const weak = c.firstTimeFixRate < 0.6 && c.finished > 0;
                  return (
                    <tr key={c.subcontractorId} className={`transition-colors ${weak ? "bg-rose-50/30 hover:bg-rose-50/60" : "hover:bg-slate-50/80"}`}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{sub?.name ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-500 font-medium">{sub?.region ?? "—"}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-700">{c.totalJobs}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold tabular-nums ${weak ? "text-rose-700" : "text-emerald-700"}`}>
                          {c.finished ? fmtPct(c.firstTimeFixRate) : "—"}
                        </span>
                        {weak && (
                          <span className="ml-2 inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold uppercase text-rose-800">
                            Below Target
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {c.reworkVisits > 0 ? (
                          <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700 ring-1 ring-inset ring-rose-200">
                            {c.reworkVisits}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-medium">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-label="Jobs">
        <div className="mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Installation &amp; Service Jobs
            <span className="ml-2 font-normal normal-case text-slate-500">({jobs.length} total)</span>
          </h2>
        </div>
        {jobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            description="Jobs for your organization will appear here once they are created."
          />
        ) : (
          <OpsJobsTable
            jobs={mappedJobs as unknown as import("@/features/ops/components/OpsJobsTable").JobRowItem[]}
            initialExpandedId={
              searchParams?.expand
                ? searchParams.expand === "1" || searchParams.expand === "true"
                  ? (mappedJobs[0]?.id ?? null)
                  : (mappedJobs.find((j) => j.id === searchParams.expand)?.id ?? mappedJobs[0]?.id ?? null)
                : null
            }
          />
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, sub, bad }: { label: string; value: string; sub: string; bad?: boolean }) {
  return (
    <Card className={`interactive-card relative overflow-hidden p-5 shadow-[0_1px_3px_0_rgba(15,23,42,0.03)] hover:shadow-xs transition-all ${bad ? "border-l-4 border-l-rose-500 bg-rose-50/20" : "border-l-4 border-l-slate-300"}`}>
      <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-2 text-3xl font-black tracking-tight tabular-nums ${bad ? "text-rose-700" : "text-slate-900"}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-500 font-medium">{sub}</div>
    </Card>
  );
}
