jest.mock("@/lib/db", () => ({
  prisma: {
    job: { groupBy: jest.fn() },
    $queryRaw: jest.fn(),
  },
}));

import { prisma } from "@/lib/db";
import { getOpsPortfolioAggregates } from "./ops-queries";
import { REWORK_COST_USD } from "./domain";

describe("getOpsPortfolioAggregates", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("aggregates KPIs, tab counts, and scorecards from DB groups", async () => {
    (prisma.job.groupBy as unknown as jest.Mock).mockResolvedValue([
      { status: "CLOSED", _count: { _all: 3 } },
      { status: "VERIFIED", _count: { _all: 1 } },
      { status: "SUBMITTED", _count: { _all: 2 } },
      { status: "REWORK", _count: { _all: 1 } },
      { status: "ASSIGNED", _count: { _all: 3 } },
    ]);

    (prisma.$queryRaw as unknown as jest.Mock).mockResolvedValue([
      {
        subcontractorId: "sub-1",
        totalJobs: 6,
        finished: 3,
        firstTimeFix: 3,
        reworkVisits: 0,
      },
      {
        subcontractorId: "sub-2",
        totalJobs: 4,
        finished: 1,
        firstTimeFix: 0,
        reworkVisits: 2,
      },
    ]);

    const res = await getOpsPortfolioAggregates("org-1");

    expect(res.counts).toEqual({ all: 10, review: 2, rework: 1 });
    expect(res.metrics).toEqual({
      finishedJobs: 4,
      firstTimeFix: 3,
      firstTimeFixRate: 0.75,
      reworkVisits: 2,
      awaitingReview: 2,
      reworkOpen: 1,
      estReworkCostUsd: 2 * REWORK_COST_USD,
      estReworkCostEur: 2 * REWORK_COST_USD,
      reworkCostPer1000Units: Math.round((2 / 4) * 1000 * REWORK_COST_USD),
    });
    expect(res.scorecards).toEqual([
      {
        subcontractorId: "sub-1",
        finished: 3,
        firstTimeFixRate: 1,
        reworkVisits: 0,
        totalJobs: 6,
      },
      {
        subcontractorId: "sub-2",
        finished: 1,
        firstTimeFixRate: 0,
        reworkVisits: 2,
        totalJobs: 4,
      },
    ]);
  });

  it("handles empty organization safely without NaN", async () => {
    (prisma.job.groupBy as unknown as jest.Mock).mockResolvedValue([]);
    (prisma.$queryRaw as unknown as jest.Mock).mockResolvedValue([]);

    const res = await getOpsPortfolioAggregates("org-empty");

    expect(res.counts).toEqual({ all: 0, review: 0, rework: 0 });
    expect(res.metrics.firstTimeFixRate).toBe(0);
    expect(res.metrics.reworkCostPer1000Units).toBe(0);
    expect(res.scorecards).toEqual([]);
  });
});
