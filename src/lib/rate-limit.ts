"use strict";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./db";

const WINDOW_MS = 60 * 1000; // 1-minute windows
// Stale windows are never reused (the key embeds windowStart), so prune
// anything older than this to keep the table bounded.
const COUNTER_RETENTION_MS = 60 * 60 * 1000; // 1 hour

function getDefaultMaxRequests(): number {
  const parsed = Number(process.env.RATE_LIMIT_MAX_REQUESTS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

/**
 * Get the client's real IP address, proxy-aware.
 * Behind Vercel, `x-forwarded-for` carries the original client IP as the
 * first entry in the chain. Fall back to `x-real-ip`, then "unknown".
 */
export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Rate limit key format: "{endpoint}:{ip}:{windowStart}"
 * This enables cross-instance rate limiting via a shared PostgreSQL store.
 * `key` has a UNIQUE constraint so concurrent increments are serialized
 * by the database (see checkRateLimit).
 */
function rateLimitKey(endpoint: string, ip: string, windowStart: number): string {
  return `${endpoint}:${ip}:${windowStart}`;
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
  const cutoff = Date.now() - COUNTER_RETENTION_MS;
  const result = await prisma.rateLimitCounter.deleteMany({
    where: { windowStart: { lt: cutoff } },
  });
  return result.count;
}

/**
 * Atomic rate limit check using PostgreSQL.
 * Uses upsert on the UNIQUE `key` column with an atomic `increment`, so
 * concurrent requests are serialized by the database and cannot exceed
 * the limit through a read-then-write race. The rare create/create race
 * (duplicate key) is retried as an increment.
 *
 * Returns { allowed, remaining, resetAt, limit, backendError }.
 * On backend failure, fails open: allows the request but reports
 * `backendError` so callers can surface `X-RateLimit-Backend: unverified`.
 */
export async function checkRateLimit(
  request: NextRequest,
  endpoint: string,
  customMax?: number,
  windowMs: number = WINDOW_MS
): Promise<{ allowed: boolean; remaining: number; resetAt: number; limit: number; backendError?: string }> {
  const limit = customMax ?? getDefaultMaxRequests();
  const ip = getClientIp(request);
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const key = rateLimitKey(endpoint, ip, windowStart);
  const resetAt = windowStart + windowMs;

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
    void pruneRateLimitCounters().catch(() => {});

    const count = record.count;
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
      limit,
      backendError: undefined,
    };
  } catch (error) {
    // Log a sanitized message only: raw DB errors may contain connection
    // details and must never reach the client (see response below).
    const message = error instanceof Error ? error.message : "unknown error";
    console.error(`[RateLimit] Database error checking rate limit: ${message}`);
    // Fail open: allow the request but document that abuse protection is unverified
    return {
      allowed: true,
      remaining: limit,
      resetAt: Date.now() + windowMs,
      limit,
      backendError: "Rate limit store unavailable - abuse protection unverified",
    };
  }
}

/**
 * Rate limit middleware for Next.js API routes.
 * Wraps a handler function and checks rate limits before executing.
 *
 * Each endpoint specifies its name via the `endpoint` parameter.
 * Rate limit info is added to response headers.
 * On backend failure, allows the request but marks rate limiting as unverified.
 */
export function withRateLimit(
  endpoint: string,
  handler: (request: NextRequest) => Promise<NextResponse>,
  options: {
    limit?: number; // requests per window (overrides default)
    windowMs?: number; // time window in milliseconds
  } = {}
) {
  return async (request: NextRequest) => {
    const limit = options.limit ?? getDefaultMaxRequests();
    const windowMs = options.windowMs ?? WINDOW_MS;

    const result = await checkRateLimit(request, endpoint, limit, windowMs);

    if (!result.allowed) {
      // Rate limit exceeded - return 429 with retry-after
      const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000);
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
    const response = await handler(request);
    response.headers.set("x-rate-limit-limit", String(result.limit));
    response.headers.set("x-rate-limit-remaining", String(result.remaining));
    response.headers.set("x-rate-limit-reset", String(result.resetAt));
    // Backend status header
    response.headers.set("X-RateLimit-Backend", result.backendError ? "unverified" : "active");
    return response;
  };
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
 * NOTE: login (NextAuth credentials authorize + loginAction server action) is
 * NOT covered by this middleware. It relies on per-account lockout after 5
 * failed attempts (see src/lib/auth.ts handleFailedLogin). Per-IP throttling
 * for login remains a hardening gap — see completion report.
 */
export { WINDOW_MS };
export const MAX_REQUESTS_PER_WINDOW = getDefaultMaxRequests();
