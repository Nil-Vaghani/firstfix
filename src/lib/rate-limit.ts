"use strict";

import { NextRequest, NextResponse } from "next/server";
import Redis from "ioredis";
import { prisma } from "./db";
import { getServerEnv } from "./env";
import { problemResponse } from "./errors";
import { logger } from "./logger";
import { runWithRequestContext } from "./request-context";

const WINDOW_MS = 60 * 1000; // 1-minute windows
// Stale windows are never reused (the key embeds windowStart), so prune
// anything older than this to keep the table bounded.
const COUNTER_RETENTION_MS = 60 * 60 * 1000; // 1 hour

function getDefaultMaxRequests(): number {
  const configured = getServerEnv().RATE_LIMIT_MAX_REQUESTS;
  return configured ?? 60;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
  count: number;
  backendError?: string;
}

export interface RateLimitConsumeResult {
  count: number;
  resetAt: number;
}

export interface RateLimitStore {
  readonly name: "postgres" | "redis";
  consume(
    key: string,
    windowStart: bigint,
    windowMs: number,
  ): Promise<RateLimitConsumeResult>;
}

export function getClientIp(request: NextRequest): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "unknown";
}

export function getClientIpFromHeaders(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "unknown";
}

function rateLimitKey(endpoint: string, ip: string, windowStart: bigint, userId?: string): string {
  return userId ? `${endpoint}:${ip}:${userId}:${windowStart}` : `${endpoint}:${ip}:${windowStart}`;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export class PostgresRateLimitStore implements RateLimitStore {
  readonly name = "postgres" as const;

  async consume(
    key: string,
    windowStart: bigint,
    windowMs: number,
  ): Promise<RateLimitConsumeResult> {
    const resetAt = Number(windowStart + BigInt(windowMs));
    let record: { count: number };
    try {
      record = await prisma.rateLimitCounter.upsert({
        where: { key },
        create: { key, count: 1, windowStart },
        update: { count: { increment: 1 } },
        select: { count: true },
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      record = await prisma.rateLimitCounter.update({
        where: { key },
        data: { count: { increment: 1 } },
        select: { count: true },
      });
    }
    return { count: record.count, resetAt };
  }
}

const REDIS_CONSUME_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local pttl = redis.call("PTTL", KEYS[1])
if pttl < 0 then
  pttl = tonumber(ARGV[1])
  redis.call("PEXPIRE", KEYS[1], pttl)
end
return { current, pttl }
`;

export class RedisRateLimitStore implements RateLimitStore {
  readonly name = "redis" as const;
  private client: Redis;

  constructor(redisUrl: string, client?: Redis) {
    this.client =
      client ??
      new Redis(redisUrl, {
        maxRetriesPerRequest: 1,
        enableReadyCheck: false,
        lazyConnect: true,
      });
  }

  async consume(
    key: string,
    _windowStart: bigint,
    windowMs: number,
  ): Promise<RateLimitConsumeResult> {
    const res = (await this.client.eval(
      REDIS_CONSUME_LUA,
      1,
      `rl:${key}`,
      String(windowMs),
    )) as [number | string, number | string];
    const count = Number(res[0]);
    const pttl = Math.max(1, Number(res[1]) || windowMs);
    return {
      count,
      resetAt: Date.now() + pttl,
    };
  }
}

let cachedRedisStore: { url: string; store: RedisRateLimitStore } | null = null;
const defaultPostgresStore = new PostgresRateLimitStore();

export function getRateLimitStore(
  env: Record<string, string | undefined> = process.env,
): RateLimitStore {
  const redisUrl = env.REDIS_URL?.trim();
  if (!redisUrl) {
    return defaultPostgresStore;
  }
  if (cachedRedisStore && cachedRedisStore.url === redisUrl) {
    return cachedRedisStore.store;
  }
  const store = new RedisRateLimitStore(redisUrl);
  cachedRedisStore = { url: redisUrl, store };
  return store;
}

export async function pruneRateLimitCounters(): Promise<number> {
  const cutoff = BigInt(Date.now() - COUNTER_RETENTION_MS);
  const result = await prisma.rateLimitCounter.deleteMany({
    where: { windowStart: { lt: cutoff } },
  });
  return result.count;
}

export async function checkRateLimitWithKey(
  key: string,
  windowStart: bigint,
  limit: number,
  windowMs: number = WINDOW_MS,
  store: RateLimitStore = getRateLimitStore(),
): Promise<RateLimitResult> {
  try {
    const { count, resetAt } = await store.consume(key, windowStart, windowMs);
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
      limit,
      count,
      backendError: undefined,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    logger.error("rate_limit.db_error", { message, backend: store.name });
    return {
      allowed: true,
      remaining: limit,
      resetAt: Date.now() + windowMs,
      limit,
      count: 0,
      backendError: "Rate limit store unavailable - abuse protection unverified",
    };
  }
}

export async function checkRateLimit(
  request: NextRequest,
  endpoint: string,
  customMax?: number,
  windowMs: number = WINDOW_MS,
): Promise<RateLimitResult> {
  const limit = customMax ?? getDefaultMaxRequests();
  const ip = getClientIp(request);
  const now = Date.now();
  const windowStart = BigInt(Math.floor(now / windowMs) * windowMs);
  const key = rateLimitKey(endpoint, ip, windowStart);
  return checkRateLimitWithKey(key, windowStart, limit, windowMs);
}

export function withRateLimit<T extends unknown[]>(
  endpoint: string,
  handler: (request: NextRequest, ...rest: T) => Promise<NextResponse>,
  options: {
    limit?: number;
    windowMs?: number;
    failClosed?: boolean;
  } = {},
) {
  return async (request: NextRequest, ...rest: T) => {
    const requestId = request.headers.get("x-request-id")?.trim() || undefined;
    return runWithRequestContext({ requestId }, async () => {
      const limit = options.limit ?? getDefaultMaxRequests();
      const windowMs = options.windowMs ?? WINDOW_MS;
      const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));

      const result = await checkRateLimit(request, endpoint, limit, windowMs);
      const resetSeconds = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));

      if (result.backendError && options.failClosed) {
        return problemResponse({
          status: 503,
          detail: "Service temporarily unavailable",
          instance: request.nextUrl.pathname,
          headers: {
            "X-RateLimit-Backend": "unverified",
          },
        });
      }

      if (!result.allowed) {
        const retryAfter = resetSeconds;
        return problemResponse({
          status: 429,
          detail: "Rate limit exceeded",
          instance: request.nextUrl.pathname,
          extensions: { retryAfter },
          headers: {
            "Retry-After": String(retryAfter),
            RateLimit: `limit=${result.limit}, remaining=0, reset=${resetSeconds}`,
            "RateLimit-Policy": `${result.limit};w=${windowSeconds}`,
            "X-RateLimit-Backend": result.backendError ? "unverified" : "active",
          },
        });
      }

      const response = await handler(request, ...rest);
      response.headers.set("x-rate-limit-limit", String(result.limit));
      response.headers.set("x-rate-limit-remaining", String(result.remaining));
      response.headers.set("x-rate-limit-reset", String(result.resetAt));
      response.headers.set(
        "RateLimit",
        `limit=${result.limit}, remaining=${result.remaining}, reset=${resetSeconds}`,
      );
      response.headers.set("RateLimit-Policy", `${result.limit};w=${windowSeconds}`);
      response.headers.set("X-RateLimit-Backend", result.backendError ? "unverified" : "active");
      return response;
    });
  };
}

export async function checkServerActionRateLimit(
  headers: Headers,
  endpoint: string,
  limit: number,
  windowMs: number = WINDOW_MS,
  userId?: string,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const ip = getClientIpFromHeaders(headers);
  const now = Date.now();
  const windowStart = BigInt(Math.floor(now / windowMs) * windowMs);
  const key = rateLimitKey(endpoint, ip, windowStart, userId);
  const result = await checkRateLimitWithKey(key, windowStart, limit, windowMs);
  if (!result.allowed || result.backendError) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export { WINDOW_MS };
export const MAX_REQUESTS_PER_WINDOW = getDefaultMaxRequests();
