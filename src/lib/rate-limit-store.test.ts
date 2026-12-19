import { NextRequest, NextResponse } from "next/server";
import {
  getRateLimitStore,
  PostgresRateLimitStore,
  RedisRateLimitStore,
  checkRateLimitWithKey,
  withRateLimit,
} from "./rate-limit";

jest.mock("./db", () => ({
  prisma: {
    rateLimitCounter: {
      upsert: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}));

describe("pluggable RateLimitStore", () => {
  it("selects PostgresRateLimitStore by default when REDIS_URL is unset", () => {
    const store = getRateLimitStore({});
    expect(store).toBeInstanceOf(PostgresRateLimitStore);
    expect(store.name).toBe("postgres");
  });

  it("selects RedisRateLimitStore when REDIS_URL is configured", () => {
    const store = getRateLimitStore({ REDIS_URL: "redis://localhost:6379" });
    expect(store).toBeInstanceOf(RedisRateLimitStore);
    expect(store.name).toBe("redis");
  });

  it("executes atomic Lua eval on RedisRateLimitStore and enforces limit", async () => {
    const mockRedis = {
      eval: jest.fn().mockResolvedValueOnce([1, 60000]).mockResolvedValueOnce([6, 45000]),
    };
    const store = new RedisRateLimitStore("redis://localhost:6379", mockRedis as never);

    const first = await checkRateLimitWithKey("k1", BigInt(1000), 5, 60000, store);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(4);

    const blocked = await checkRateLimitWithKey("k1", BigInt(1000), 5, 60000, store);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(mockRedis.eval).toHaveBeenCalledTimes(2);
  });

  it("returns standard Retry-After, RateLimit, and RateLimit-Policy headers on 429", async () => {
    const { prisma } = await import("./db");
    (prisma.rateLimitCounter.upsert as jest.Mock).mockResolvedValue({ count: 99 });

    const handler = withRateLimit(
      "test-endpoint",
      async () => NextResponse.json({ ok: true }),
      { limit: 5, windowMs: 60_000 },
    );
    const res = await handler(new NextRequest("http://localhost:3000/api/test"));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBeTruthy();
    expect(res.headers.get("RateLimit")).toContain("limit=5, remaining=0");
    expect(res.headers.get("RateLimit-Policy")).toBe("5;w=60");
  });
});
