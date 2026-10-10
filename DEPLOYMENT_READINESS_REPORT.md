# FirstFix — Deployment Readiness Report (Phase 6)

- Date: 2026-10-10 (UTC)
- Branch: `feat/deployment-readiness` (created from verified `fix/auth-csrf-storage-reliability`)
- Base commit: `42d3277` ("fix(ci): invoke production build through npm script")
- Verification: `git rev-parse HEAD` == `42d3277` at branch creation; `42d3277` confirmed ancestor of HEAD; working tree clean except preserved untracked `COMPLETION_REPORT.md`.
- Scope: preparation + safe non-production verification only. No push, merge, deploy, or production modification was performed.

## 1. Branch and base commit

| Item | Evidence |
|---|---|
| Starting branch | `fix/auth-csrf-storage-reliability` |
| HEAD at audit | `42d3277` (verified via `git cat-file -t` + `git show -s`) |
| New branch | `feat/deployment-readiness`, created with `git checkout -b` (no history rewrite) |
| Untracked file | `COMPLETION_REPORT.md` preserved (still untracked, untouched) |
| Remote | `origin https://github.com/Nil-Vaghani/firstfix.git` (no push performed) |

## 2. Environment configuration inventory

Code references were collected with `grep process.env` across `src/` plus `.env.example` / `DEPLOY.md`. Values were never printed; only presence was checked against local `.env`.

| Variable | Purpose (code ref) | Target env | Status |
|---|---|---|---|
| `DATABASE_URL` | Prisma runtime datasource (`prisma/schema.prisma`, `prisma.config.ts`); only var enforced by `src/lib/env.ts` | Local / Preview / Prod (each its own Neon branch) | SET locally (Neon dev branch, see §4). Preview + Prod require manual dashboard entry |
| `DIRECT_DATABASE_URL` | Direct (non-pooled) Neon URL for `prisma migrate deploy` | Build/Prod/Preview-migration | MISSING locally (deploy worked via `DATABASE_URL`; still required for Vercel build command) — manual setup |
| `NEXTAUTH_SECRET` (Auth.js v5 also honours `AUTH_SECRET`) | Session/JWT signing (`src/lib/auth-config.ts` via NextAuth; no hardcoded fallback) | All | MISSING locally — manual setup; Preview needs a fresh value (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` / `AUTH_URL` (+ `NEXT_PUBLIC_APP_URL`) | Auth callback + password-reset link host (`src/lib/email.ts`) | All (per-environment URL) | `NEXT_PUBLIC_APP_URL` present in example only; values are per-environment — manual setup |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` | Photo upload/confirm/view/delete/promote (`src/lib/storage.ts`); CSP `img-src` (`next.config.ts`) | All (Preview MUST use test bucket) | MISSING locally — photo routes return 503 until configured; manual setup |
| `R2_TEST_*` (`R2_TEST_BUCKET_NAME`, `R2_TEST_ACCESS_KEY_ID`, `R2_TEST_SECRET_ACCESS_KEY`, `R2_TEST_PREFIX`) | Isolation for live integration tests (`scripts/r2-live-verify.ts`, new) | Local/CI Preview testing | NEW convention documented in `.env.example`; no values exist yet — manual setup |
| `VERCEL_CRON_SECRET` (fallback alias `CRON_SECRET`) | Cleanup route auth (`src/app/api/internal/cleanup/route.ts`) | Preview / Prod | MISSING locally — route correctly returns 503 when unconfigured; manual setup |
| `RESEND_API_KEY` / `FROM_EMAIL` | Password-reset delivery (`src/lib/email.ts`; skipped with warning when unset) | Prod (optional); leave unset or sandbox in Preview | MISSING — acceptable for Preview; manual setup for Prod |
| `RATE_LIMIT_MAX_REQUESTS` | Default rate-limit window (`src/lib/rate-limit.ts`, default 60) | All (optional) | Default applies; set only to override |
| `PENDING_CLEANUP_MAX_AGE_MS` | Abandoned-upload age gate (`src/lib/storage.ts`, default 1h) | All (optional) | Default applies |
| `NEXT_PUBLIC_ERROR_TRACKING_URL` | Optional error-reporting endpoint (`src/lib/monitoring.ts`) | All (optional) | MISSING — acceptable |
| CI `DATABASE_URL` | Placeholder `postgresql://ci:ci@localhost:5432/ci` in `.github/workflows/ci.yml` for offline generate/validate; never a real DB | CI only | CONFIRMED placeholder (commented as such) |

Key distinctions: `.env.example` + `DEPLOY.md` describe intent, not deployed state. No evidence exists that any Preview/Production env var is configured — all require manual dashboard access. Auth.js v5 reads `AUTH_SECRET`/`AUTH_URL` natively with `NEXTAUTH_*` as fallback; `DEPLOY.md` documents `NEXTAUTH_*`, which remains valid, but operators should know both names.

## 3. R2 test results (real vs mocked, strictly separated)

### Live provider test — BLOCKED (not run)

- New harness: `scripts/r2-live-verify.ts` (run: `npx tsx scripts/r2-live-verify.ts`).
- Result: `setup: BLOCKED — R2 test credentials not configured` (local `.env` contains no `R2_*` vars; verified by name-only presence check).
- The harness enforces: dedicated test bucket (refuses production-like names unless explicitly allowed), unique `r2-live/<runId>/` prefix per run, ownership-scoped cleanup (deletes only keys it created), and never logs presigned URLs/credentials.
- Planned 10 live checks (authorize→PUT→HEAD→promote→view→isolation→invalid→oversize→delete-temp-preserves-final→replay) plus 3 DB-backed checks deferred to Preview fixtures: all recorded as `blocked`/`not run`, NOT as passes.
- Setup instructions are in the script header and `DEPLOY.md` §5b. No mocked test is claimed as live success.

### Mocked unit/integration tests — PASSED (not live evidence)

- `npx jest --runInBand`: **8 suites / 94 tests passed**.
- `src/lib/reconcile.test.ts` (fake R2 + mocked Prisma): **10/10 passed** — covers temp delete, final-object recovery, missing-temp row removal, R2-outage retry, cleanup/confirm race, non-temp-key reporting, active-upload exclusion, idempotency, confirmed-leftover removal.
- Route-level auth scoping (upload-authorize org check, confirm PENDING guard + replay-safe promotion, view CONFIRMED-only + org check, delete ownership rules) is covered by existing suites; live cross-org rejection still requires Preview fixtures.

## 4. Migration review and non-production application results

Pending migrations (SQL re-inspected):

- `20261010073000_rate_limit_key_unique`: `DROP INDEX RateLimitCounter_key_idx` → `CREATE UNIQUE INDEX RateLimitCounter_key_key ON RateLimitCounter(key)`. Safe, additive constraint; serializes concurrent upserts.
- `20261010090000_photo_temp_key`: `ALTER TABLE PhotoAsset ADD COLUMN tempObjectKey TEXT` (nullable, no backfill). Safe.

Target verification (metadata only, no strings printed):

- `SELECT current_database(), current_user, inet_server_addr()` → `neondb` / `neondb_owner` / Neon host; host `ep-morning-sky-atn2iu49.c-9.us-east-1.aws.neon.tech` (dev branch, demo data only — NOT production).
- Pre-apply `prisma migrate status` listed exactly the two migrations above as pending; `_prisma_migrations` showed 3 applied entries; `tempObjectKey` column absent; `RateLimitCounter_key_idx` non-unique — all consistent.

Application (documented `prisma migrate deploy` workflow, dev DB only):

- `npm run db:migrate:deploy` → both migrations applied, "successfully applied".
- Post-apply: `npm run db:migrate:status` → **"Database schema is up to date!"**; `npx prisma validate` → **valid**; unique index `RateLimitCounter_key_key` present; `tempObjectKey` column present; no production workflow (`db push`/reset/seed) used.
- Never ran production migrations; production target was never configured locally.

## 5. Handling of the 22 existing PENDING photo records

Investigation (pre-cleanup):

- `groupBy status` → exactly **22 PENDING**, 0 in any other status.
- Sample rows: `objectKey = demo/<org>/<job>/<check>/placeholder.jpg`, `filename = placeholder.jpg`, **no `/temp/` segment** — i.e. demo/seed placeholders with no real R2 objects, not recoverable uploads.
- Per `cleanupAbandonedUploads` logic, expired PENDING rows without a `/temp/` key are **reported** (`reportedCount++`) and only the stale DB row is removed; **no R2 object is touched** on this path. They are never auto-confirmed (confirmation requires magic-byte + size validation of a real temp object).

Live verification outcome:

- The authenticated cleanup-route test (§6) ran against this dev DB and processed exactly these 22 rows: all classified "without /temp/ key", rows removed, no R2 calls possible (R2 unconfigured). Post-run `groupBy` → **0 PhotoAsset rows**; checks (68) and jobs (14) untouched; no CONFIRMED records existed or were harmed.
- This is empirical confirmation of the placeholder path. Dev fixtures lost: the 22 demo PENDING rows (restorable with `npm run db:seed`, which was deliberately NOT run to avoid wiping any other local dev data — reseed on demand).
- Production impact: none (dev DB only; production data never accessed).

## 6. Vercel Cron configuration and runtime status

Configuration (`vercel.json` + `src/app/api/internal/cleanup/route.ts`):

- Schedule `0 2 * * *` (daily 02:00 UTC) → valid on **all** Vercel plans incl. Hobby (sub-24h needs Pro; daily is compliant).
- Auth: `VERCEL_CRON_SECRET` with `CRON_SECRET` fallback alias; accepts `Authorization: Bearer` or `x-vercel-cron-secret`; **never query params** (code explicitly ignores them); secret read server-side only.
- Handler runs full `reconcilePhotoOrphans()` (confirmed-leftover temp removal + expired-PENDING cleanup with final-object recovery); idempotent, bounded (500/run), CONFIRMED finals never selected.

Runtime verification (local route execution, tsx-driven):

| Case | Result |
|---|---|
| Secret unconfigured | **503** "Cleanup not configured" — verified |
| No credentials | **401** — verified |
| Wrong secret | **401** — verified |
| Secret in query param only | **401** (ignored) — verified |
| Correct `Authorization: Bearer` | **200** with counts — verified (first run processed the 22 demo rows; rerun 200 with zeros → idempotent) |
| Correct `x-vercel-cron-secret` | **200** — verified |

NOT verified: execution against an actual Vercel deployment (no deployment performed in this phase). `DEPLOY.md` §5b contains the Preview cron setup + troubleshooting. Cron is **configured + locally runtime-verified, deployed execution pending**.

## 7. Preview deployment preparation status

- [x] `vercel.json` cron schedule validated for Hobby plan
- [x] Preview env-var checklist produced (§2; per-env values pending manual dashboard entry)
- [x] Separate Neon Preview branch procedure documented (`DEPLOY.md` §5b) with target-verification query
- [x] R2 test-bucket procedure + live harness documented; `.env.example` gained `R2_TEST_*` convention
- [x] Auth URL/secret + cron secret + email-sandbox guidance documented
- [x] Migration command (`prisma migrate deploy`) + status/validate verification procedure documented
- [x] Health-check (`/api/health`) + smoke paths + rollback/troubleshooting documented
- [x] CSP reviewed against app + R2 flow (below) — no weakening applied
- [ ] Actual Preview deployment + testing — explicitly NOT done (awaits approval)

CSP review (`next.config.ts`): `default-src 'self'`; `script-src 'self' 'unsafe-inline' https://js.stripe.com`; `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: https://<R2_ACCOUNT>.r2.cloudflarestorage.com`; `frame-ancestors 'none'` (+ `X-Frame-Options: DENY`); `form-action 'self'`; HSTS preload; nosniff; strict referrer; restrictive permissions-policy. Compatibility notes: (a) uploads use presigned PUTs to the R2 endpoint — `connect-src 'self'` does not block top-level PUTs from the browser but any `fetch()`-based upload/status poll to the R2 host would be blocked; current flow PUTs via direct URL navigation/fetch — verify in Preview and, if blocked, add the R2 host to `connect-src` narrowly rather than broadening `default-src`. (b) `img-src` interpolates `R2_ACCOUNT_ID` at build time — a missing/rotated account ID bakes a wrong host into headers; ensure the Preview/Prod value is set at build time. (c) `unsafe-inline` scripts/styles retained for Tailwind/Next.js — accepted, flagged for future nonce migration. No headers were weakened in this phase.

## 8. TypeScript, lint, tests, Prisma validation, build results

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **PASS** (0 errors) |
| ESLint | `npx eslint .` | **PASS** (0 errors, 32 pre-existing warnings, e.g. unused `error` bindings in `storage.ts`, unused `res` in tests) |
| Unit tests | `npx jest --runInBand` | **PASS** (8 suites, 94 tests) |
| Prisma validate | `npx prisma validate` | **PASS** (schema valid) |
| Migration status | `npm run db:migrate:status` | **PASS** ("Database schema is up to date!") |
| Production build | `npm run build` | **PASS** (all routes incl. `/api/internal/cleanup` compiled) |
| CI workflows | `.github/workflows/ci.yml` | Unchanged and previously green; local equivalents all pass |

No tests were weakened or skipped; no `.next` output was edited.

## 9. Missing credentials and manual setup steps

All require human dashboard access — never paste production secrets into chat:

1. **Neon**: create Preview branch; set Preview `DATABASE_URL` (pooled) + `DIRECT_DATABASE_URL` (direct). Verify with metadata query before migrating.
2. **R2**: create `firstfix-photos-test` bucket + scoped token; set `R2_ACCOUNT_ID` / `R2_TEST_*` / Preview `R2_BUCKET_NAME`. Run `scripts/r2-live-verify.ts`.
3. **Auth**: generate Preview `NEXTAUTH_SECRET` (`openssl rand -base64 32`); set `NEXTAUTH_URL`/`NEXT_PUBLIC_APP_URL` to the Preview URL after first deploy (then redeploy).
4. **Cron**: generate `VERCEL_CRON_SECRET` (`openssl rand -hex 32`); set on Preview; confirm Vercel Cron sends the bearer automatically.
5. **Email**: leave `RESEND_API_KEY` unset in Preview (or sandbox sender).
6. **Vercel**: confirm Build Command includes `prisma migrate deploy` per `DEPLOY.md` §5; attach Preview env vars to the Preview environment only.

## 10. Remaining security and operational risks

1. **Live R2 unverified** — presigned PUT/Copy/GET against real R2, cross-org rejection at the HTTP layer, and 5MB/ magic-byte gates have only mocked coverage. Mitigation: test bucket + harness + Preview fixtures before any production traffic.
2. **Deployed cron unverified** — local 200s do not prove Vercel invokes the schedule with the right secret. Mitigation: post-deploy, check Vercel Cron logs + hit the route manually with the secret.
3. **`connect-src 'self'` vs R2 host** — may block fetch-based upload/status calls in the browser; confirm in Preview (§7 note).
4. **Build-time CSP interpolation** — wrong/missing `R2_ACCOUNT_ID` at build time silently breaks photo rendering; pin per-environment build env.
5. **Rate limiting is DB-backed per deployment** — shared PostgreSQL counters work across instances, but quota state is per-environment DB; no cross-region Redis. Acceptable for Preview; revisit for scale.
6. **Session strategy is database-backed (30d, 1y remember)** — verify `NEXTAUTH_SECRET` rotation plan and session-table growth.
7. **Seed placeholders as PENDING PhotoAssets** — the seed creates demo PENDING rows that cleanup will remove; consider seeding CONFIRMED demos or no photo rows to avoid confusion (not changed in this phase).
8. **No production backup/restore drill in this phase** — Neon PITR/branch-restore documented in `DEPLOY.md` §8 but not exercised.

## 11. Recommendation

**READY FOR PREVIEW** — safe to create a Vercel Preview deployment with an isolated Neon branch + R2 test bucket and execute `DEPLOY.md` §5b.

Explicitly NOT ready for production review: live R2 integration and deployed cron execution remain unverified by design of this phase, and no production credentials/environments were touched. Next gate after Preview: real-bucket R2 report, deployed cron log evidence, Preview smoke results — then (and only then) a production-review decision.

---

### Files changed in this phase (unpushed, on `feat/deployment-readiness`)

- `scripts/r2-live-verify.ts` (new) — isolated live R2 harness with ownership-scoped cleanup.
- `.env.example` — `R2_TEST_*` isolation convention + `CRON_SECRET` alias note.
- `DEPLOY.md` — new §5b Preview deployment procedure (env, migration verify, R2 live check, health/smoke, rollback).
- `DEPLOYMENT_READINESS_REPORT.md` (this file).

Suggested commit: `chore(deploy): prepare safe preview and integration verification` (do not push without approval).
