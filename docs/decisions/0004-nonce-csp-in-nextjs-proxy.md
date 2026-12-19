# 0004 — Per-Request Nonce CSP in Next.js 16 `proxy.ts`

- **Status:** Accepted
- **Date:** 2026-12-18

## Context
Static `Content-Security-Policy` headers in `next.config.ts` required `'unsafe-inline'` in `script-src` so Next.js hydration scripts could execute.

## Decision
Generate a cryptographic per-request nonce in `src/proxy.ts`, set `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'` on both forwarded request headers and response headers, and remove the static CSP header from `next.config.ts`.

## Consequences
- Eliminates `'unsafe-inline'` from `script-src` in production.
- All matched routes render dynamically with per-request nonces.
