/**
 * Rate-limit INT4 overflow regression tests (mocked Prisma — no database).
 *
 * Root cause of the login outage behind the Auth.js fix: `windowStart` held
 * unix-millisecond timestamps (~1.8e12) in a PostgreSQL INTEGER column (max
 * 2147483647), so every counter upsert failed and fail-closed throttles
 * denied all logins. The column is now BIGINT; these tests pin the bigint
 * plumbing, unchanged key semantics, numeric public results (JSON-safe),
 * and preserved allow/deny/fail-open behavior.
 */
import { prisma } from "@/lib/db";
import {
  checkRateLimitWithKey,
  checkRateLimit,
  pruneRateLimitCounters,
} from "./rate-limit";
import { checkLoginAllowed } from "./login-throttle";

jest.mock("@/lib/db", () => ({
  prisma: {
    rateLimitCounter: {
      upsert: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}));

const mockUpsert = prisma.rateLimitCounter.upsert as unknown as jest.Mock;
const mockUpdate = prisma.rateLimitCounter.update as unknown as jest.Mock;
const mockDeleteMany = prisma.rateLimitCounter.deleteMany as unknown as jest.Mock;

// Exact value from the real production-log failure:
// "Unable to fit integer value '1791639360000' into an INT4".
const OVERFLOW_MS = 1791639360000;
const INT4_MAX = 2147483647;

beforeEach(() => {
  jest.clearAllMocks();
  mockUpsert.mockResolvedValue({ count: 1 });
  mockDeleteMany.mockResolvedValue({ count: 0 });
});

describe("INT4 overflow fix", () => {
  it("writes unix-ms windowStart as bigint (would throw as INT4)", async () => {
    expect(OVERFLOW_MS).toBeGreaterThan(INT4_MAX);
    await checkLoginAllowed({ ip: "1.2.3.4", email: "ops@example.com", now: OVERFLOW_MS });
    expect(mockUpsert).toHaveBeenCalled();
    const arg = mockUpsert.mock.calls[0][0];
    expect(typeof arg.create.windowStart).toBe("bigint");
    expect(arg.create.windowStart).toBe(BigInt(OVERFLOW_MS));
  });

  it("keeps counter-key digits identical (no key-format change)", async () => {
    await checkLoginAllowed({ ip: "1.2.3.4", email: "ops@example.com", now: OVERFLOW_MS });
    const keys = mockUpsert.mock.calls.map((c) => c[0].create.key as string);
    expect(keys).toContain(`login:ip:1.2.3.4:${OVERFLOW_MS}`);
    expect(keys.some((k) => k.startsWith("login:account:") && k.endsWith(`:${OVERFLOW_MS}`))).toBe(
      true
    );
  });

  it("returns an exact numeric resetAt with no bigint leaking into results", async () => {
    const result = await checkRateLimitWithKey("k", BigInt(OVERFLOW_MS), 10, 60_000);
    expect(result.resetAt).toBe(OVERFLOW_MS + 60_000);
    expect(typeof result.resetAt).toBe("number");
    expect(() => JSON.stringify(result)).not.toThrow();
  });

  it("computes bigint windows in the NextRequest wrapper too", async () => {
    const request = { headers: { get: () => null } };
    const result = await checkRateLimit(request as never, "login", 10, 60_000);
    const arg = mockUpsert.mock.calls[0][0];
    expect(typeof arg.create.windowStart).toBe("bigint");
    expect(result.resetAt).toBe(Number(arg.create.windowStart) + 60_000);
  });

  it("prunes with a bigint cutoff", async () => {
    await pruneRateLimitCounters();
    const arg = mockDeleteMany.mock.calls[0][0];
    expect(typeof arg.where.windowStart.lt).toBe("bigint");
  });
});

describe("allow/deny/reset behavior preserved", () => {
  it("allows up to the limit and denies beyond it", async () => {
    mockUpsert.mockResolvedValueOnce({ count: 10 });
    await expect(
      checkRateLimitWithKey("k", BigInt(OVERFLOW_MS), 10, 60_000)
    ).resolves.toMatchObject({ allowed: true, remaining: 0, count: 10 });
    mockUpsert.mockResolvedValueOnce({ count: 11 });
    await expect(
      checkRateLimitWithKey("k", BigInt(OVERFLOW_MS), 10, 60_000)
    ).resolves.toMatchObject({ allowed: false, remaining: 0, count: 11 });
  });

  it("retries a create/create race as an increment", async () => {
    const race = Object.assign(new Error("unique"), { code: "P2002" });
    mockUpsert.mockRejectedValueOnce(race);
    mockUpdate.mockResolvedValueOnce({ count: 2 });
    await expect(
      checkRateLimitWithKey("k", BigInt(OVERFLOW_MS), 10, 60_000)
    ).resolves.toMatchObject({ allowed: true, count: 2 });
    expect(mockUpdate).toHaveBeenCalled();
  });

  it("fails open with a JSON-safe numeric result on backend failure", async () => {
    mockUpsert.mockRejectedValueOnce(new Error("connection refused"));
    const result = await checkRateLimitWithKey("k", BigInt(OVERFLOW_MS), 10, 60_000);
    expect(result).toMatchObject({ allowed: true, limit: 10, count: 0 });
    expect(typeof result.backendError).toBe("string");
    expect(() => JSON.stringify(result)).not.toThrow();
  });

  it("login throttle still denies over-limit attempts with numeric retry", async () => {
    mockUpsert.mockResolvedValue({ count: 11 });
    const verdict = await checkLoginAllowed({
      ip: "1.2.3.4",
      email: "ops@example.com",
      now: OVERFLOW_MS,
    });
    expect(verdict.allowed).toBe(false);
    expect(typeof verdict.retryAfterSec).toBe("number");
  });
});
