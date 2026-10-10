/**
 * Login throttling tests (mocked Prisma — no database required).
 *
 * The mock simulates the shared PostgreSQL counter table with an in-memory
 * map: sequential calls from "different instances" hit the same map, which
 * models cross-instance sharing. Real concurrency serialization comes from
 * the database upsert in production.
 */
import { prisma } from "@/lib/db";
import {
  checkLoginAllowed,
  hashAccountId,
  LOGIN_ACCOUNT_MAX_ATTEMPTS,
  LOGIN_IP_MAX_ATTEMPTS,
  LOGIN_WINDOW_MS,
} from "./login-throttle";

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

// Shared "PostgreSQL table": key -> count.
const table = new Map<string, number>();
let failBackend = false;

function installDefaultMock() {
  table.clear();
  failBackend = false;
  mockUpsert.mockImplementation(async (args: { where: { key: string } }) => {
    if (failBackend) {
      throw new Error("connection refused");
    }
    const key = args.where.key;
    const next = (table.get(key) ?? 0) + 1;
    table.set(key, next);
    return { count: next };
  });
  mockUpdate.mockImplementation(async (args: { where: { key: string } }) => {
    if (failBackend) {
      throw new Error("connection refused");
    }
    const key = args.where.key;
    const next = (table.get(key) ?? 0) + 1;
    table.set(key, next);
    return { count: next };
  });
  mockDeleteMany.mockResolvedValue({ count: 0 });
}

beforeEach(() => {
  installDefaultMock();
});

describe("login throttling (shared PostgreSQL counters)", () => {
  it("allows a successful login within limits", async () => {
    const verdict = await checkLoginAllowed({ ip: "10.0.0.1", email: "user@example.com" });
    expect(verdict).toEqual({ allowed: true });
  });

  it("blocks repeated failures from one IP after the limit", async () => {
    const ip = "10.0.0.2";
    for (let i = 0; i < LOGIN_IP_MAX_ATTEMPTS; i++) {
      const v = await checkLoginAllowed({ ip, email: `victim${i}@example.com` });
      expect(v.allowed).toBe(true);
    }
    const blocked = await checkLoginAllowed({ ip, email: "victim@example.com" });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("keeps different IPs in independent buckets", async () => {
    for (let i = 0; i < LOGIN_IP_MAX_ATTEMPTS; i++) {
      await checkLoginAllowed({ ip: "10.0.0.3", email: `u${i}@example.com` });
    }
    const other = await checkLoginAllowed({ ip: "10.0.0.4", email: "other@example.com" });
    expect(other.allowed).toBe(true);
  });

  it("shares the account bucket across IPs (spray protection)", async () => {
    const email = "target@example.com";
    for (let i = 0; i < LOGIN_ACCOUNT_MAX_ATTEMPTS; i++) {
      const v = await checkLoginAllowed({ ip: `192.168.1.${i}`, email });
      expect(v.allowed).toBe(true);
    }
    // 11th attempt from a fresh IP is still denied via the shared account key.
    const spray = await checkLoginAllowed({ ip: "192.168.9.9", email });
    expect(spray.allowed).toBe(false);
  });

  it("treats equivalent email spellings as one account", async () => {
    expect(hashAccountId("User@Example.com")).toBe(hashAccountId("user@example.com"));
    expect(hashAccountId("user@example.com")).toBe(hashAccountId("  USER@example.com  "));
  });

  it("serializes concurrent attempts (no overshoot at the logic layer)", async () => {
    const results = await Promise.all(
      Array.from({ length: LOGIN_IP_MAX_ATTEMPTS + 5 }, (_, i) =>
        checkLoginAllowed({ ip: "10.0.0.5", email: `c${i}@example.com`, now: 1_700_000_000_000 })
      )
    );
    expect(results.filter((r) => r.allowed).length).toBe(LOGIN_IP_MAX_ATTEMPTS);
    expect(results.filter((r) => !r.allowed).length).toBe(5);
  });

  it("resets in a new window (no permanent lockout / DoS)", async () => {
    const ip = "10.0.0.6";
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < LOGIN_IP_MAX_ATTEMPTS; i++) {
      await checkLoginAllowed({ ip, email: `w${i}@example.com`, now: t0 });
    }
    expect((await checkLoginAllowed({ ip, email: "w@example.com", now: t0 })).allowed).toBe(false);
    const nextWindow = await checkLoginAllowed({
      ip,
      email: "w@example.com",
      now: t0 + LOGIN_WINDOW_MS + 1,
    });
    expect(nextWindow.allowed).toBe(true);
  });

  it("fails closed without leaking internals when the backend is down", async () => {
    failBackend = true;
    const verdict = await checkLoginAllowed({ ip: "10.0.0.7", email: "someone@example.com" });
    expect(verdict.allowed).toBe(false);
    expect(verdict.backendError).toBeDefined();
    // The verdict carries no account identifiers, IPs, or DB error text.
    const serialized = JSON.stringify(verdict);
    expect(serialized).not.toContain("someone@example.com");
    expect(serialized).not.toContain("10.0.0.7");
    expect(serialized).not.toContain("connection refused");
  });
});
