import type { Metadata } from "next";
import { Prisma } from "@prisma/client";

export const metadata: Metadata = {
  title: "Operations Dashboard",
  robots: { index: false, follow: false },
};
import { prisma } from "@/lib/db";
import { AlertTriangle } from "lucide-react";
import {
  topReworkDriverFromScorecards,
  computeReworkCostUsd,
  REWORK_COST_USD,
  fmtPct,
  fmtUsd,
} from "@/lib/domain";
import { JobStatus } from "@/lib/enums";
import {
  getOpsPortfolioAggregates,
  OPS_JOBS_PAGE_SIZE,
  OPS_OPTIONS_LIMIT,
} from "@/lib/ops-queries";
import { ScorecardTable } from "@/features/ops/components/ScorecardTable";
import { CreateJobModal } from "@/features/ops/components/CreateJobModal";
import { CreateSubcontractorModal } from "@/features/ops/components/CreateSubcontractorModal";
import { CreateTeamMemberModal } from "@/features/ops/components/CreateTeamMemberModal";
import { OpsJobsTable } from "@/features/ops/components/OpsJobsTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireServerOpsOrAdmin, getServerOrgId } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

type OpsFilter = "all" | "review" | "rework";

function parseFilter(raw: string | undefined): OpsFilter {
  if (raw === "review" || raw === "rework") return raw;
  return "all";
}

export default async function OpsDashboard(props: {
  searchParams?: Promise<{
    expand?: string;
    page?: string;
    filter?: string;
    q?: string;
  }>;
}) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const session = await requireServerOpsOrAdmin();
  const orgId = await getServerOrgId();
  const canManageTeam = session.user.role === "ORG_ADMIN" || session.user.role === "SUPER_ADMIN";

  const filter = parseFilter(searchParams?.filter);
  const query = (searchParams?.q ?? "").trim().slice(0, 100);
  const rawPage = Number.parseInt(searchParams?.page ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const jobWhere: Prisma.JobWhereInput = {
    organizationId: orgId,
    ...(filter === "review" ? { status: JobStatus.SUBMITTED } : {}),
    ...(filter === "rework" ? { status: JobStatus.REWORK } : {}),
    ...(query
      ? {
          OR: [
            { jobNumber: { contains: query, mode: "insensitive" } },
            { installerName: { contains: query, mode: "insensitive" } },
            { building: { street: { contains: query, mode: "insensitive" } } },
            { building: { city: { contains: query, mode: "insensitive" } } },
            { subcontractor: { name: { contains: query, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [aggregates, totalFiltered, jobs, subcontractors, installers] = await Promise.all([
    getOpsPortfolioAggregates(orgId),
    prisma.job.count({ where: jobWhere }),
    prisma.job.findMany({
      where: jobWhere,
      select: {
        id: true,
        jobNumber: true,
        type: true,
        status: true,
        scheduledDate: true,
        installerName: true,
        subcontractorId: true,
        checks: {
          select: {
            id: true,
            label: true,
            labelDe: true,
            type: true,
            required: true,
            done: true,
            valueText: true,
            unit: true,
            expectedMin: true,
            expectedMax: true,
            photoId: true,
            photo: { select: { id: true, status: true } },
          },
        },
        visits: {
          select: {
            id: true,
            date: true,
            reason: true,
          },
        },
        building: {
          select: {
            street: true,
            city: true,
            postalCode: true,
            units: true,
            heatingType: true,
          },
        },
        subcontractor: {
          select: {
            id: true,
            name: true,
            region: true,
          },
        },
      },
      orderBy: { scheduledDate: "desc" },
      skip: (page - 1) * OPS_JOBS_PAGE_SIZE,
      take: OPS_JOBS_PAGE_SIZE,
    }),
    prisma.subcontractor.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, region: true },
      orderBy: { name: "asc" },
      take: OPS_OPTIONS_LIMIT,
    }),
    prisma.user.findMany({
      where: { organizationId: orgId, role: "INSTALLER", status: "ACTIVE" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: OPS_OPTIONS_LIMIT,
    }),
  ]);

  const mappedJobs = jobs.map((j) => ({
    ...j,
    checks: j.checks.map((c) => ({
      ...c,
      photoStatus: c.photo?.status ?? null,
    })),
  }));

  const m = aggregates.metrics;
  const cards = aggregates.scorecards;
  const ranked = [...cards].sort((a, b) => a.firstTimeFixRate - b.firstTimeFixRate);
  const subById = new Map(subcontractors.map((s) => [s.id, s]));
  const driver = topReworkDriverFromScorecards(cards);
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
        <div className="flex flex-wrap items-center gap-2.5">
          {canManageTeam && <CreateTeamMemberModal />}
          <CreateJobModal
            subcontractors={subcontractors}
            installers={installers.map((i) => ({ id: i.id, name: i.name ?? "Unnamed Installer" }))}
          />
        </div>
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

      <section aria-label="Key metrics" className="space-y-3">
        <div className="grid gap-4 md:grid-cols-3">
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface-subtle px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-border-hairline bg-surface px-2 py-0.5 text-xs font-semibold text-body">
              Illustrative
            </span>
            <span className="font-medium text-ink">Projected per 1,000 jobs:</span>
            <span className="text-xs text-body">
              based on {m.finishedJobs} finished job{m.finishedJobs === 1 ? "" : "s"} at $280 / visit
            </span>
          </div>
          <span className="text-base font-bold tabular-nums text-ink">
            {fmtUsd(m.reworkCostPer1000Units)}
          </span>
        </div>
      </section>

      <section aria-label="Subcontractor scorecards" className="min-w-0">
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
        )}
      </section>

      <section aria-label="Jobs">
        <div className="mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-body">
            Installation &amp; Service Jobs
            <span className="ml-2 font-normal normal-case tabular-nums text-body">({aggregates.counts.all} total)</span>
          </h2>
        </div>
        {aggregates.counts.all === 0 ? (
          <EmptyState
            title="No jobs yet"
            description="Jobs for your organization will appear here once they are created."
          />
        ) : (
          <OpsJobsTable
            jobs={mappedJobs as unknown as import("@/features/ops/components/OpsJobsTable").JobRowItem[]}
            counts={aggregates.counts}
            totalFiltered={totalFiltered}
            page={page}
            pageSize={OPS_JOBS_PAGE_SIZE}
            initialFilter={filter}
            initialQuery={query}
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
