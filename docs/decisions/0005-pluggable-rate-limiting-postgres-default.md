# 0005 — Pluggable Rate Limiting with PostgreSQL Default and Optional Redis

- **Status:** Accepted
- **Date:** 2026-12-18

## Context
Solo developers and small teams benefit from zero-extra-infrastructure deployments, while high-traffic multi-instance deployments need low-latency in-memory rate limiting.

## Decision
Define a `RateLimitStore` interface in `src/lib/rate-limit.ts` with `PostgresRateLimitStore` as the default and `RedisRateLimitStore` (atomic Lua script) activated automatically when `REDIS_URL` is set.

## Consequences
- Zero Redis required for local development, CI, and small production deployments.
- Seamless opt-in to Redis without application code changes.
