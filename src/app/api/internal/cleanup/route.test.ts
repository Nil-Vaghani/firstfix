import { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("@/lib/storage", () => ({
  reconcilePhotoOrphans: jest.fn().mockResolvedValue({
    cleanedCount: 0,
    recoveredCount: 0,
    failedCount: 0,
    reportedCount: 0,
  }),
}));

jest.mock("@/lib/rate-limit", () => ({
  pruneRateLimitCounters: jest.fn().mockResolvedValue(0),
}));

describe("GET /api/internal/cleanup auth", () => {
  const originalCronSecret = process.env.CRON_SECRET;
  const originalVercelCronSecret = process.env.VERCEL_CRON_SECRET;

  afterEach(() => {
    if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalCronSecret;

    if (originalVercelCronSecret === undefined) delete process.env.VERCEL_CRON_SECRET;
    else process.env.VERCEL_CRON_SECRET = originalVercelCronSecret;
  });

  it("returns 503 when no cron secret is configured", async () => {
    delete process.env.CRON_SECRET;
    delete process.env.VERCEL_CRON_SECRET;
    const res = await GET(new NextRequest("http://localhost:3000/api/internal/cleanup"));
    expect(res.status).toBe(503);
  });

  it("rejects missing, wrong-length, or mismatched secrets with 401", async () => {
    process.env.CRON_SECRET = "super-secret-cron-value";

    const missing = await GET(new NextRequest("http://localhost:3000/api/internal/cleanup"));
    expect(missing.status).toBe(401);

    const short = await GET(
      new NextRequest("http://localhost:3000/api/internal/cleanup", {
        headers: { authorization: "Bearer short" },
      }),
    );
    expect(short.status).toBe(401);

    const wrong = await GET(
      new NextRequest("http://localhost:3000/api/internal/cleanup", {
        headers: { authorization: "Bearer super-secret-cron-valuX" },
      }),
    );
    expect(wrong.status).toBe(401);
  });

  it("accepts matching Bearer or x-vercel-cron-secret header", async () => {
    process.env.CRON_SECRET = "super-secret-cron-value";

    const okBearer = await GET(
      new NextRequest("http://localhost:3000/api/internal/cleanup", {
        headers: { authorization: "Bearer super-secret-cron-value" },
      }),
    );
    expect(okBearer.status).toBe(200);

    const okHeader = await GET(
      new NextRequest("http://localhost:3000/api/internal/cleanup", {
        headers: { "x-vercel-cron-secret": "super-secret-cron-value" },
      }),
    );
    expect(okHeader.status).toBe(200);
  });
});
