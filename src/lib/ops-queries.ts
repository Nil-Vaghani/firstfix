import { prisma } from "@/lib/db";
import {
  REWORK_COST_USD,
  type Metrics,
  type Scorecard,
} from "@/lib/domain";
import { JobStatus } from "@/lib/enums";

export const OPS_JOBS_PAGE_SIZE = 25;
export const OPS_OPTIONS_LIMIT = 200;

export interface SubcontractorAggregateRow {
  subcontractorId: string;
  totalJobs: number;
  finished: number;
  firstTimeFix: number;
  reworkVisits: number;
}

export interface OpsPortfolioAggregates {
  metrics: Metrics;
  scorecards: Scorecard[];
  counts: {
    all: number;
    review: number;
    rework: number;
  };
}

/**
 * Compute portfolio KPIs, filter tab counts, and subcontractor scorecards
 * using database-side aggregation instead of loading all jobs/checks/visits
 * into application memory.
 */
export async function getOpsPortfolioAggregates(
  organizationId: string,
): Promise<OpsPortfolioAggregates> {
  const [statusGroups, subAggRows] = await Promise.all([
    prisma.job.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { _all: true },
    }),
    prisma.$queryRaw<SubcontractorAggregateRow[]>`
      SELECT
        j."subcontractorId" AS "subcontractorId",
        COUNT(*)::int AS "totalJobs",
        COUNT(*) FILTER (WHERE j."status" IN ('VERIFIED', 'CLOSED'))::int AS "finished",
        COUNT(*) FILTER (
          WHERE j."status" IN ('VERIFIED', 'CLOSED')
            AND COALESCE(v."visitCount", 0) <= 1
        )::int AS "firstTimeFix",
        COALESCE(SUM(GREATEST(0, COALESCE(v."visitCount", 0) - 1)), 0)::int AS "reworkVisits"
      FROM "Job" j
      LEFT JOIN (
        SELECT v."jobId", COUNT(*)::int AS "visitCount"
        FROM "Visit" v
        INNER JOIN "Job" j2 ON j2."id" = v."jobId"
        WHERE j2."organizationId" = ${organizationId}
        GROUP BY v."jobId"
      ) v ON v."jobId" = j."id"
      WHERE j."organizationId" = ${organizationId}
      GROUP BY j."subcontractorId"
    `,
  ]);

  let totalAll = 0;
  let awaitingReview = 0;
  let reworkOpen = 0;
  for (const row of statusGroups) {
    const count = Number(row._count._all) || 0;
    totalAll += count;
    if (row.status === JobStatus.SUBMITTED) awaitingReview = count;
    if (row.status === JobStatus.REWORK) reworkOpen = count;
  }

  let finishedJobs = 0;
  let firstTimeFix = 0;
  let reworkVisits = 0;

  const cards: Scorecard[] = subAggRows.map((row) => {
    const total = Number(row.totalJobs) || 0;
    const finished = Number(row.finished) || 0;
    const ftf = Number(row.firstTimeFix) || 0;
    const rwVisits = Number(row.reworkVisits) || 0;

    finishedJobs += finished;
    firstTimeFix += ftf;
    reworkVisits += rwVisits;

    return {
      subcontractorId: row.subcontractorId,
      finished,
      firstTimeFixRate: finished > 0 ? ftf / finished : 0,
      reworkVisits: rwVisits,
      totalJobs: total,
    };
  });

  const firstTimeFixRate = finishedJobs > 0 ? firstTimeFix / finishedJobs : 0;
  const reworkPerFinished = finishedJobs > 0 ? reworkVisits / finishedJobs : 0;
  const estCost = reworkVisits * REWORK_COST_USD;

  return {
    metrics: {
      finishedJobs,
      firstTimeFix,
      firstTimeFixRate,
      reworkVisits,
      awaitingReview,
      reworkOpen,
      estReworkCostUsd: estCost,
      estReworkCostEur: estCost,
      reworkCostPer1000Units: Math.round(reworkPerFinished * 1000 * REWORK_COST_USD),
    },
    scorecards: cards,
    counts: {
      all: totalAll,
      review: awaitingReview,
      rework: reworkOpen,
    },
  };
}
