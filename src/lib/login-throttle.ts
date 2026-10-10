"use strict";

import { createHash } from "crypto";
import { checkRateLimitWithKey, WINDOW_MS, type RateLimitResult } from "./rate-limit";

// Login throttling: two shared, windowed layers over the PostgreSQL counters.
//  - IP layer: caps credential-stuffing / brute force from a single source.
//  - Account layer: caps password-spraying against one account from many
//    sources. Windowed (not permanent), so it cannot be weaponized into a
//    persistent denial-of-service; the pre-existing per-account lockout
//    (5 failures -> 15 min, see auth.ts) remains as the second layer.
export const LOGIN_WINDOW_MS = WINDOW_MS;
export const LOGIN_IP_MAX_ATTEMPTS = 10;
export const LOGIN_ACCOUNT_MAX_ATTEMPTS = 10;

export interface LoginThrottleInput {
  /** Client IP resolved without trusting spoofable headers (see getClientIpFromHeaders). */
  ip: string;
  /** Raw account identifier as submitted (email). Normalized + hashed internally. */
  email: string;
  /** Unix ms; defaults to Date.now(). Exposed for tests. */
  now?: number;
}

export interface LoginThrottleVerdict {
  allowed: boolean;
  /** Set when the rate-limit backend could not be reached. Login fails closed. */
  backendError?: string;
  retryAfterSec?: number;
}

/** Normalize an account identifier so equivalent spellings share a bucket. */
export function normalizeAccountId(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Hash the account id for counter keys so the RateLimitCounter table does
 * not store plaintext emails.
 */
export function hashAccountId(email: string): string {
  return createHash("sha256").update(normalizeAccountId(email)).digest("hex");
}

function windowStartFor(now: number, windowMs: number): bigint {
  return BigInt(Math.floor(now / windowMs) * windowMs);
}

function toDenied(result: RateLimitResult): LoginThrottleVerdict {
  return {
    allowed: false,
    backendError: result.backendError,
    retryAfterSec: Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000)),
  };
}

/**
 * Check whether a login attempt may proceed.
 * Shared across all application instances via PostgreSQL counters.
 *
 * Failure semantics (deliberately uniform — callers must return the same
 * generic "invalid credentials" response for every denial so account
 * existence is never exposed):
 * - IP bucket exceeded -> deny.
 * - Account bucket exceeded -> deny.
 * - Backend unreachable on either check -> deny (fail-closed). Login
 *   requires database access anyway, so no legitimate user is harmed beyond
 *   the outage itself, and abuse protection is never silently lost.
 */
export async function checkLoginAllowed(input: LoginThrottleInput): Promise<LoginThrottleVerdict> {
  const now = input.now ?? Date.now();
  const windowStart = windowStartFor(now, LOGIN_WINDOW_MS);
  const ipKey = `login:ip:${input.ip}:${windowStart}`;
  const accountKey = `login:account:${hashAccountId(input.email)}:${windowStart}`;

  const [ipResult, accountResult] = await Promise.all([
    checkRateLimitWithKey(ipKey, windowStart, LOGIN_IP_MAX_ATTEMPTS, LOGIN_WINDOW_MS),
    checkRateLimitWithKey(accountKey, windowStart, LOGIN_ACCOUNT_MAX_ATTEMPTS, LOGIN_WINDOW_MS),
  ]);

  // Backend failure on either layer fails closed for login.
  if (ipResult.backendError || accountResult.backendError) {
    console.error("[LoginThrottle] Rate-limit backend unavailable - denying login attempt");
    return {
      allowed: false,
      backendError: "Rate limit store unavailable - login denied pending backend recovery",
    };
  }

  if (!ipResult.allowed) return toDenied(ipResult);
  if (!accountResult.allowed) return toDenied(accountResult);

  return { allowed: true };
}
