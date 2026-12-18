import { NextRequest } from "next/server";
import { GET as healthGet } from "./route";
import { GET as healthzGet } from "../healthz/route";

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: jest.fn((_name: string, handler: unknown) => handler),
}));

jest.mock("@/lib/db", () => ({
  prisma: {
    $queryRaw: jest.fn().mockResolvedValue([1]),
  },
}));

describe("Health endpoints detail gating (F-15)", () => {
  const originalCronSecret = process.env.CRON_SECRET;

  afterEach(() => {
    if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalCronSecret;
  });

  it("omits capabilities, version, and commitSha from public /api/health", async () => {
    process.env.CRON_SECRET = "health-secret-123";
    const res = await healthGet(new NextRequest("http://localhost:3000/api/health"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("healthy");
    expect(body.capabilities).toBeUndefined();
    expect(body.version).toBeUndefined();
    expect(body.commitSha).toBeUndefined();
  });

  it("includes capabilities and build info on /api/health when cron secret is provided", async () => {
    process.env.CRON_SECRET = "health-secret-123";
    const res = await healthGet(
      new NextRequest("http://localhost:3000/api/health", {
        headers: { authorization: "Bearer health-secret-123" },
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.capabilities).toBeDefined();
    expect(body.version).toBeDefined();
  });

  it("keeps /api/healthz minimal without version or commitSha", async () => {
    const res = await healthzGet(new NextRequest("http://localhost:3000/api/healthz"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.version).toBeUndefined();
    expect(body.commitSha).toBeUndefined();
  });
});
