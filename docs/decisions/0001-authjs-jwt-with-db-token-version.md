# 0001 — Auth.js v5 JWT Strategy with DB `tokenVersion` Revalidation

- **Status:** Accepted
- **Date:** 2026-12-18

## Context
Auth.js v5 CredentialsProvider does not support the database session strategy (`UnsupportedStrategy`), yet production security requires immediate session invalidation on password reset, account erasure, or deactivation.

## Decision
Use Auth.js `strategy: "jwt"` for cookie transport (`src/lib/auth-config.ts`), and re-validate `session.user.id`, `status === "ACTIVE"`, and `tokenVersion` against PostgreSQL in `getServerSession()` (`src/lib/server-auth.ts`, React `cache()`-deduplicated per request).

## Consequences
- Immediate revocation on `tokenVersion` increment (password reset, GDPR erasure) without breaking CredentialsProvider.
- One cached DB user lookup per authenticated SSR/action request.
