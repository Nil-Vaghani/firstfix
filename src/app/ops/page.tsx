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
import { JobStatus } from "@/lib/enums";
import { StatusBadge } from "@/features/ops/components/StatusBadge";
import { ReworkChart } from "@/features/ops/components/ReworkChart";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireServerOpsOrAdmin, getServerOrgId } from "@/lib/server-auth";

// Revalidate every 60 seconds (ops dashboard can show slightly stale data)
export const revalidate = 60;
export const dynamic = "force-dynamic";

type Filter = "all" | "review" | "rework";

interface OpsDashboardProps {
  searchParams: Promise<{ filter?: string }>;
}

export default async function OpsDashboard({ searchParams }: OpsDashboardProps) {
  const orgId = await getServerOrgId();
  await requireServerOpsOrAdmin();
  const { filter: rawFilter } = await searchParams;
  const filter: Filter = rawFilter === "review" || rawFilter === "rework" ? rawFilter : "all";

  const jobs = await prisma.job.findMany({
    where: { organizationId: orgId },
    include: { checks: true, visits: true, building: true, subcontractor: true },
    orderBy: { scheduledDate: "desc" },
  });
  const m = metrics(jobs as unknown as JobLike[]);
  const cards = scorecards(jobs as unknown as JobLike[]);
  const ranked = [...cards].sort((a, b) => a.firstTimeFixRate - b.firstTimeFixRate);
  const subById = new Map(jobs.map((j) => [j.subcontractorId, j.subcontractor]));
  const driver = topReworkDriver(jobs as unknown as JobLike[]);
  const driverName = driver ? subById.get(driver.subcontractorId)?.name : null;

  const visibleJobs =
    filter === "review"
      ? jobs.filter((j) => j.status === JobStatus.SUBMITTED)
      : filter === "rework"
        ? jobs.filter((j) => j.status === JobStatus.REWORK)
        : jobs;

  const filters: Array<{ key: Filter; label: string; count: number; href: string }> = [
    { key: "all", label: "All jobs", count: jobs.length, href: "/ops" },
    { key: "review", label: "Awaiting review", count: m.awaitingReview, href: "/ops?filter=review" },
    { key: "rework", label: "Rework open", count: m.reworkOpen, href: "/ops?filter=rework" },
  ];

  const ftfWeak = m.finishedJobs > 0 && m.firstTimeFixRate < 0.6;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Operations dashboard</h1>
        <p className="text-sm text-slate-500">Field-install quality across the rollout — live.</p>
      </div>

      {driver && driverName && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <span className="mt-0.5 shrink-0 rounded-md bg-amber-200 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-800">Insight</span>
          <p className="text-sm text-amber-900">
            <span className="font-semibold">{driverName}</span> is driving{" "}
            <span className="font-semibold">{fmtPct(driver.costShare)}</span> of your rework cost
            ({fmtEur(driver.costEur)} across {driver.reworkVisits} return visit{driver.reworkVisits === 1 ? "" : "s"})
            at a {fmtPct(driver.firstTimeFixRate)} first-time-fix rate.
            <span className="text-amber-800"> Tighten this partner first.</span>
          </p>
        </div>
      )}

      <section aria-label="Key metrics" className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <Card className="border-l-4 border-l-brand-500 p-5">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">First-time-fix rate</div>
            <div className={`mt-1 text-4xl font-bold tabular-nums ${ftfWeak ? "text-rose-600" : "text-emerald-600"}`}>{fmtPct(m.firstTimeFixRate)}</div>
            <div className="mt-1 text-sm text-slate-500">{m.firstTimeFix} of {m.finishedJobs} finished jobs fixed first time</div>
          </Card>
          <Kpi label="Repeat visits" value={String(m.reworkVisits)} sub="avoidable return trips" bad={m.reworkVisits > 0} />
          <Kpi label="Est. rework cost" value={fmtEur(m.estReworkCostEur)} sub="@ €280 / return trip" bad={m.estReworkCostEur > 0} />
          <Kpi label="Projected / 1,000 units" value={fmtEur(m.reworkCostPer1000Units)} sub="rework at current rate" bad={m.reworkCostPer1000Units > 0} />
        </div>

        <nav aria-label="Job filters" className="flex flex-wrap gap-2">
          {filters.map((f) => {
            const active = filter === f.key;
            return (
              <Link
                key={f.key}
                href={f.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 ${
                  active
                    ? "bg-slate-900 text-white ring-slate-900"
                    : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {f.label}
                <span className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
                  {f.count}
                </span>
              </Link>
            );
          })}
        </nav>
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
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Subcontractor scorecards</h2>
        {ranked.length === 0 ? (
          <EmptyState
            title="No scorecards yet"
            description="Subcontractor rankings will appear here once jobs exist for your organization."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[620px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Subcontractor</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Region</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">Jobs</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">First-time-fix</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">Repeat visits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ranked.map((c) => {
                  const sub = subById.get(c.subcontractorId);
                  const weak = c.firstTimeFixRate < 0.6 && c.finished > 0;
                  return (
                    <tr key={c.subcontractorId} className={weak ? "bg-rose-50/40" : undefined}>
                      <td className="px-4 py-2.5 font-medium">{sub?.name ?? "—"}</td>
                      <td className="px-4 py-2.5 text-slate-500">{sub?.region ?? "—"}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{c.totalJobs}</td>
                      <td className="px-4 py-2.5 text-right">
                        <span className={`font-semibold tabular-nums ${weak ? "text-rose-700" : "text-emerald-600"}`}>
                          {c.finished ? fmtPct(c.firstTimeFixRate) : "—"}
                        </span>
                        {weak && <span className="ml-1.5 text-xs font-normal text-rose-700">below target</span>}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {c.reworkVisits > 0 ? <span className="font-medium text-rose-700">{c.reworkVisits}</span> : <span className="text-slate-500">0</span>}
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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            {filter === "review" ? "Jobs awaiting review" : filter === "rework" ? "Jobs in rework" : "All jobs"}
            <span className="ml-2 font-normal normal-case text-slate-500">({visibleJobs.length})</span>
          </h2>
          {filter !== "all" && (
            <Link href="/ops" className="rounded-md px-2 py-1 text-sm font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
              Clear filter
            </Link>
          )}
        </div>
        {jobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            description="Jobs for your organization will appear here once they are created."
          />
        ) : visibleJobs.length === 0 ? (
          <EmptyState
            title={filter === "review" ? "Nothing awaiting review" : "No open rework"}
            description="All clear — switch back to see every job."
            action={
              <Link href="/ops" className="inline-flex min-h-10 items-center rounded-lg bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50">
                Show all jobs
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Job</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Type</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Building</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Subcontractor</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">Visits</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleJobs.map((j) => (
                  <tr key={j.id} className="transition-colors hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Link href={`/ops/jobs/${j.id}`} className="rounded font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
                        {j.jobNumber}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{TYPE_LABEL[j.type] ?? j.type}</td>
                    <td className="px-4 py-2.5 text-slate-600">{j.building.street}, {j.building.city}</td>
                    <td className="px-4 py-2.5 text-slate-600">{j.subcontractor.name}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <span className={j.visits.length > 1 ? "font-semibold text-rose-700" : "text-slate-600"}>{j.visits.length}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5"><StatusBadge status={j.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, sub, bad }: { label: string; value: string; sub: string; bad?: boolean }) {
  return (
    <Card>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold tabular-nums ${bad ? "text-rose-600" : "text-slate-900"}`}>{value}</div>
      <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
    </Card>
  );
}
