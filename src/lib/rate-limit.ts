"use strict";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./db";
import { logger } from "./logger";

const WINDOW_MS = 60 * 1000; // 1-minute windows
// Stale windows are never reused (the key embeds windowStart), so prune
// anything older than this to keep the table bounded.
const COUNTER_RETENTION_MS = 60 * 60 * 1000; // 1 hour

function getDefaultMaxRequests(): number {
  const parsed = Number(process.env.RATE_LIMIT_MAX_REQUESTS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

/**
 * Result of a rate-limit check.
 * `backendError` is set when the PostgreSQL backend could not be reached:
 * the check is unverified and callers must decide per the backend-failure
 * policy (fail-open with `X-RateLimit-Backend: unverified`, or fail-closed
 * for sensitive endpoints — never claim protection is active).
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
  count: number;
  backendError?: string;
}

/**
 * Get the client's real IP address without trusting spoofable headers.
 * Preference order:
 *  1. `x-real-ip` — set (overwritten) by the trusted edge proxy (Vercel);
 *     a client cannot spoof what the edge overwrites.
 *  2. First entry of `x-forwarded-for` — only meaningful behind a proxy
 *     chain that appends the peer IP; treat as advisory.
 *  3. `"unknown"` — fail into a single shared bucket (safe direction:
 *     strangers share a throttle instead of escaping it).
 *
 * Deployments NOT behind a trusted edge must not accept either header from
 * untrusted peers, or an attacker can rotate identities at will.
 */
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

/** Same IP resolution for contexts without a NextRequest (e.g. Auth.js authorize). */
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

/**
 * Rate limit key format: "{endpoint}:{ip}:{windowStart}"
 * This enables cross-instance rate limiting via a shared PostgreSQL store.
 * `key` has a UNIQUE constraint so concurrent increments are serialized
 * by the database (see checkRateLimit).
 * windowStart is a bigint of unix-ms digits; template rendering emits the
 * same decimal digits as before, so key format is unchanged.
 */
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

/**
 * Delete counters for windows that can never be hit again.
 * Best-effort: callers must not fail the request if pruning fails.
 */
export async function pruneRateLimitCounters(): Promise<number> {
  const cutoff = BigInt(Date.now() - COUNTER_RETENTION_MS);
  const result = await prisma.rateLimitCounter.deleteMany({
    where: { windowStart: { lt: cutoff } },
  });
  return result.count;
}

/**
 * Atomic rate limit check for an explicit counter key.
 * This is the shared primitive behind all throttles (IP-based, account-based,
 * login, API): every application instance increments the same PostgreSQL row,
 * so limits hold across instances. Uses upsert on the UNIQUE `key` column
 * with an atomic `increment`; the rare create/create race (duplicate key) is
 * retried as an increment.
 *
 * On backend failure, fails open: allows the request but reports
 * `backendError` so callers apply the documented backend-failure policy
 * (fail-closed for sensitive endpoints) and surface
 * `X-RateLimit-Backend: unverified`. The failure is logged server-side with
 * a sanitized message only — raw database errors are never returned.
 */
export async function checkRateLimitWithKey(
  key: string,
  windowStart: bigint,
  limit: number,
  windowMs: number = WINDOW_MS
): Promise<RateLimitResult> {
  // resetAt stays a plain number for the public result (headers/JSON):
  // unix-ms is exactly representable as a double far beyond 2^53 limits.
  const resetAt = Number(windowStart + BigInt(windowMs));

  try {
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
      // Two requests created the same key concurrently; retry as an increment.
      record = await prisma.rateLimitCounter.update({
        where: { key },
        data: { count: { increment: 1 } },
        select: { count: true },
      });
    }

    // Opportunistic bounded-table maintenance; never fail the request.
    // Prune probabilistically (~1 in 20 requests) to avoid hogging database
    // connection pool with DELETE queries on every single mutation.
    // Rate limit cleanup is run out-of-band by /api/internal/cleanup cron rather
    // than on hot request paths.

    const count = record.count;
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
      limit,
      count,
      backendError: undefined,
    };
  } catch (error) {
    // Log a sanitized message only: raw DB errors may contain connection
    // details and must never reach the client (see response below).
    const message = error instanceof Error ? error.message : "unknown error";
    logger.error("rate_limit.db_error", { message });
    // Fail open: allow the request but document that abuse protection is unverified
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

/**
 * Atomic rate limit check using PostgreSQL (IP-based convenience wrapper).
 * See checkRateLimitWithKey for semantics and failure policy.
 */
export async function checkRateLimit(
  request: NextRequest,
  endpoint: string,
  customMax?: number,
  windowMs: number = WINDOW_MS
): Promise<RateLimitResult> {
  const limit = customMax ?? getDefaultMaxRequests();
  const ip = getClientIp(request);
  const now = Date.now();
  const windowStart = BigInt(Math.floor(now / windowMs) * windowMs);
  const key = rateLimitKey(endpoint, ip, windowStart);
  return checkRateLimitWithKey(key, windowStart, limit, windowMs);
}

/**
 * Rate limit middleware for Next.js API routes.
 * Wraps a handler function and checks rate limits before executing.
 *
 * Each endpoint specifies its name via the `endpoint` parameter.
 * Rate limit info is added to response headers.
 *
 * Backend-failure policy (`failClosed` option):
 * - `false` (default): availability-first. On backend failure the request
 *   proceeds, marked `X-RateLimit-Backend: unverified`. Suitable for
 *   endpoints that are inherently fail-closed via their own database access
 *   (any handler that must read Postgres fails safely on its own error path
 *   with a generic message), or low-sensitivity reads.
 * - `true`: protection-first. On backend failure (`result.backendError`)
 *   the request is rejected with 503 and a generic message — abuse
 *   protection is never silently lost, and the response never exposes
 *   database internals. Required for sensitive endpoints (login-adjacent,
 *   password reset confirmation, photo mutations).
 */
export function withRateLimit<T extends unknown[]>(
  endpoint: string,
  handler: (request: NextRequest, ...rest: T) => Promise<NextResponse>,
  options: {
    limit?: number; // requests per window (overrides default)
    windowMs?: number; // time window in milliseconds
    failClosed?: boolean; // reject with 503 when the backend is unverified
  } = {}
) {
  return async (request: NextRequest, ...rest: T) => {
    const limit = options.limit ?? getDefaultMaxRequests();
    const windowMs = options.windowMs ?? WINDOW_MS;

    const result = await checkRateLimit(request, endpoint, limit, windowMs);

    if (result.backendError && options.failClosed) {
      return new NextResponse(
        JSON.stringify({ error: "Service temporarily unavailable" }),
        {
          status: 503,
          headers: {
            "Content-Type": "application/json",
            "X-RateLimit-Backend": "unverified",
          },
        }
      );
    }

    if (!result.allowed) {
      // Rate limit exceeded - return 429 with retry-after
      const retryAfter = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
      return new NextResponse(
        JSON.stringify({
          error: "Rate limit exceeded",
          retryAfter,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(retryAfter),
            // Inform the client about the backend status
            "X-RateLimit-Backend": result.backendError ? "unverified" : "active",
          },
        }
      );
    }

    // Add rate limit info to response headers for observability
    const response = await handler(request, ...rest);
    response.headers.set("x-rate-limit-limit", String(result.limit));
    response.headers.set("x-rate-limit-remaining", String(result.remaining));
    response.headers.set("x-rate-limit-reset", String(result.resetAt));
    // Backend status header
    response.headers.set("X-RateLimit-Backend", result.backendError ? "unverified" : "active");
    return response;
  };
}

/**
 * Rate limit check for cookie-authenticated server actions (job mutations).
 * Server actions carry no NextRequest, so the caller passes the request
 * headers (via `next/headers`). Identity resolution reuses
 * `getClientIpFromHeaders` (x-real-ip first — see above).
 *
 * Fail-closed by design: when the counter backend is unreachable the
 * mutation would fail on its own database access anyway, so the request is
 * denied with a retry hint instead of running unthrottled. Returns the
 * seconds until the next window for honest Retry-After messaging.
 */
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

/**
 * Endpoint name constants for rate limiting:
 * - "login": max 10 requests per 1-minute window per IP (prevents brute force)
 * - "register": max 60 requests per 1-minute window per IP
 * - "password-reset": max 10 requests per 1-minute window per IP (prevents token enumeration)
 * - "upload-authorize": max 20 requests per 1-minute window per IP
 * - "confirm": max 20 requests per 1-minute window per IP
 *
 * These can be overridden per-call via `withRateLimit("custom-endpoint", handler, { limit: N })`.
 *
 * Environment variable:
 * - RATE_LIMIT_MAX_REQUESTS: global default (overridden per-endpoint)
 *
 * The PostgreSQL backend in this implementation enables cross-instance rate
 * limiting, since every serverless instance reads/writes the same counters.
 *
 * Backend availability:
 * - On success: `X-RateLimit-Backend: active` header, rate limits are shared across instances
 * - On failure: `X-RateLimit-Backend: unverified` header, abuse protection is
 *   disabled for that request cycle (fail-open for availability)
 *
 * Backend failure tradeoff:
 * - When the PostgreSQL backend is unavailable, the rate limiter falls back to allowing
 *   all requests. This means abuse protection is disabled for that request cycle.
 * - The `X-RateLimit-Backend: unverified` header notifies the client that rate limiting
 *   is unverified. Admins should investigate and restore the backend ASAP.
 * - The configuration is documented so operators can monitor backend health.
 *
 * NOTE: login (NextAuth credentials authorize + loginAction server action)
 * is covered by src/lib/login-throttle.ts, which layers IP-based and
 * account-based throttles over checkRateLimitWithKey and fails closed when
 * the backend is unverified.
 */
export { WINDOW_MS };
export const MAX_REQUESTS_PER_WINDOW = getDefaultMaxRequests();
