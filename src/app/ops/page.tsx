import { prisma } from "@/lib/db";
import { AlertTriangle } from "lucide-react";
import {
  metrics,
  scorecards,
  topReworkDriver,
  computeReworkCostUsd,
  REWORK_COST_USD,
  fmtPct,
  fmtUsd,
  type JobLike,
} from "@/lib/domain";
import { ReworkChart } from "@/features/ops/components/ReworkChart";
import { ScorecardTable } from "@/features/ops/components/ScorecardTable";
import { CreateJobModal } from "@/features/ops/components/CreateJobModal";
import { CreateSubcontractorModal } from "@/features/ops/components/CreateSubcontractorModal";
import { OpsJobsTable } from "@/features/ops/components/OpsJobsTable";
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

  const ftfOnTarget = m.finishedJobs > 0 && m.firstTimeFixRate >= 0.9;
  const ftfWeak = m.finishedJobs > 0 && m.firstTimeFixRate < 0.6;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-hairline pb-4">
        <div>
          <h1 className="text-2xl leading-tight sm:text-[36px] sm:leading-[44px] font-heading font-bold tracking-tight text-ink">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-body">
            Active portfolio · First-time-fix performance, callback costs ($), and subcontractor scorecards.
          </p>
        </div>
        <CreateJobModal
          subcontractors={subcontractors}
          installers={installers.map((i) => ({ id: i.id, name: i.name ?? "Unnamed Installer" }))}
        />
      </div>

      {driver && driverName && (
        <div className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-bg p-4 text-sm text-review-amber">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-review-amber" aria-hidden="true" />
          <div className="flex-1">
            <div className="font-semibold text-ink">
              Primary Rework Driver: {driverName}
            </div>
            <p className="mt-0.5 text-sm text-review-amber leading-relaxed">
              Responsible for <span className="font-semibold tabular-nums text-ink">{fmtPct(driver.costShare)}</span> of total rework costs ({fmtUsd(driver.costUsd)} across {driver.reworkVisits} repeat visit{driver.reworkVisits === 1 ? "" : "s"}) with a <span className="font-semibold tabular-nums text-ink">{fmtPct(driver.firstTimeFixRate)}</span> first-time-fix rate.
            </p>
          </div>
        </div>
      )}

      <section aria-label="Key metrics">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border-hairline bg-surface p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-body">First-time-fix rate</div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <div
                className={`text-3xl font-bold tracking-tight tabular-nums ${
                  ftfOnTarget ? "text-pass-green" : ftfWeak ? "text-rework-rose" : "text-ink"
                }`}
              >
                {fmtPct(m.firstTimeFixRate)}
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-md border border-border-hairline bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-ink">
                Target: ≥ 90%
              </span>
            </div>
            <div className="mt-1 text-xs text-body tabular-nums">
              {m.firstTimeFix} of {m.finishedJobs} finished jobs · Active portfolio
            </div>
          </div>

          <Kpi
            label="Avoidable return visits"
            value={String(m.reworkVisits)}
            sub="Repeat trips · Active portfolio"
            bad={m.reworkVisits > 0}
          />
          <Kpi
            label="Callback cost"
            value={fmtUsd(m.estReworkCostUsd)}
            sub="@ $280 / visit · Active portfolio"
            bad={m.estReworkCostUsd > 0}
          />
          <Kpi
            label="Projected per 1,000 jobs"
            value={fmtUsd(m.reworkCostPer1000Units)}
            sub={`Illustrative · based on ${m.finishedJobs} finished job${m.finishedJobs === 1 ? "" : "s"}`}
          />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_2fr] xl:items-stretch">
        <section aria-label="Rework cost by subcontractor" className="min-w-0 flex flex-col">
          <div className="mb-3 flex min-h-10 items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-body">
              Callback cost by subcontractor
            </h2>
          </div>
          <div className="flex-1">
            <ReworkChart
              rows={cards.map((c) => ({
                name: subById.get(c.subcontractorId)?.name ?? "—",
                reworkVisits: c.reworkVisits,
                firstTimeFixRate: c.firstTimeFixRate,
                finished: c.finished,
              }))}
            />
          </div>
        </section>

        <section aria-label="Subcontractor scorecards" className="min-w-0 flex flex-col">
          <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-body">
              Subcontractor scorecards
            </h2>
            <CreateSubcontractorModal />
          </div>
          {ranked.length === 0 ? (
            <EmptyState
              title="No scorecards yet"
              description="Subcontractor rankings will appear here once jobs exist for your organization."
            />
          ) : (
            <div className="flex-1">
              <ScorecardTable
                rows={ranked.map((c) => {
                  const sub = subById.get(c.subcontractorId);
                  return {
                    subcontractorId: c.subcontractorId,
                    name: sub?.name ?? "—",
                    region: sub?.region ?? "—",
                    totalJobs: c.totalJobs,
                    finished: c.finished,
                    firstTimeFixRate: c.firstTimeFixRate,
                    reworkVisits: c.reworkVisits,
                    reworkCostUsd: computeReworkCostUsd(c.reworkVisits, REWORK_COST_USD),
                  };
                })}
              />
            </div>
          )}
        </section>
      </div>

      <section aria-label="Jobs">
        <div className="mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-body">
            Installation &amp; Service Jobs
            <span className="ml-2 font-normal normal-case tabular-nums text-body">({jobs.length} total)</span>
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
    <div className="rounded-xl border border-border-hairline bg-surface p-5">
      <div className="text-xs font-semibold uppercase tracking-wider text-body">{label}</div>
      <div className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${bad ? "text-rework-rose" : "text-ink"}`}>
        {value}
      </div>
      <div className="mt-1 text-xs text-body">{sub}</div>
    </div>
  );
}
