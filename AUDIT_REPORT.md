# FirstFix Production & Open-Source Readiness Audit Report

## Progress checkpoint
- **Current Phase**: Phase 2 — CI Loop Iteration 1 on `fix/batch-5` (PR #1: https://github.com/Nil-Vaghani/firstfix/pull/1) — **STOPPED on Stop Condition 2 (`npm audit --omit=dev` High/Critical without safe non-major fix)**
- **CI Run `50278080747` (`fix/batch-5`) Results**:
  - **PASS**: `Lint & TypeScript Typecheck`, `Prisma Schema Validation`, `Unit Tests`, `Production Build`, `E2E layout (isolated PostgreSQL + seeded app)`, `Secret Scan (Gitleaks Full History)` (0 secrets), `Generate SBOM (SPDX)`.
  - **FAIL**: `Production Dependency Audit` (12 vulnerabilities: 1 Critical `next`, 9 High including `deepmerge-ts`/`effect` via `prisma@7` major upgrade, `postcss`, `sharp`, `nanoid`, `source-map-js`, `zod`), `Docker Build & Compose Smoke Test` (`minio/mc:RELEASE.2024-11-05T11-29-45Z` pull access denied).
- **Completed**:
  - Phase 0 & Phase 1 Audit.
  - **Batch 0 (`fix/batch-0`)**: `secret-scan` + `dependency-audit` CI jobs.
  - **Batch 1 (`fix/batch-1`)**: F-01, F-02, F-03, F-06, F-08 (immediate), F-10, F-19, F-20.
  - **Batch 2 (`fix/batch-2`)**: F-05, F-07, F-09, F-15, F-13 investigated.
  - **Batch 3 (`fix/batch-3`)**: F-04, F-14, F-21, F-22.
  - **Batch 4 (`fix/batch-4`)**: F-11 (multi-stage non-root `Dockerfile`, `docker-compose.yml` with Postgres/MinIO/cron, CI `docker-smoke`), F-12 (`CODE_OF_CONDUCT.md`, `CHANGELOG.md`, `RELEASING.md`, issue/PR templates, `dependabot.yml`, CI `sbom`, MIT license check), F-16 (`DEPLOY.md` Stripe cleanup), F-17 (`NEXT_PUBLIC_LOCALE` EN/DE catalogs), F-18 (`README.md` self-host, env table, upgrade/backup, fresh-clone plan).
  - **Batch 5 (`fix/batch-5`)**: Independent verification fixes — fixed `tsc --noEmit` errors in `src/lib/token-version.test.ts` (F-05), passed `NODE_ENV` into `seedTargetVerdict` in `src/lib/db-safety.ts:104-108` + `isProduction()` in `src/lib/email.ts:33` (F-03), added `Serializable` isolation & `P2034` handling for first-org bootstrap in `src/app/api/register/route.ts` (F-06), restored `DEMO_MODE`/`NEXT_PUBLIC_DEMO_MODE` backward-compatible fallback with `ENABLE_DEMO_MODE` preferred, replaced company reference in `prisma/schema.prisma:232-233`, added local-demo-only warning in `README.md`, and confirmed `.env` is untracked.
- **License Compatibility Report (F-12)**: `LICENSE` is MIT (`LICENSE:1`). All direct production dependencies in `package.json` (`next`, `react`, `react-dom`, `@prisma/client`, `@auth/prisma-adapter`, `next-auth`, `@aws-sdk/*`, `bcryptjs`, `lucide-react`, `zod`) use MIT, Apache-2.0, or ISC licenses — compatible with MIT.
- **Repo Hygiene Scan**: Zero `/home/`, `/Users/`, `@gmail.com`, `@yahoo.com`, or private URLs found. `.env` is untracked (`git ls-files .env` empty, `.gitignore:35`).
- **Accepted Risk (awaiting confirmation)**: F-13 (CSP `'unsafe-inline'`).
- **Still Open**:
  - Medium (1): **F-08 (long-term `User.subcontractorId` / `installerId` FK)** — awaiting user choice (Option 1 vs Option 2). Immediate cross-subcontractor scoping bypass is fixed.
- **NOT VERIFIED (require CI run on `fix/batch-5`)**:
  - `docker-smoke` (F-11: Docker build + `docker compose up` + `/api/readyz` + `/api/register` smoke test)
  - `sbom`, `secret-scan` (gitleaks), `dependency-audit` (`npm audit --omit=dev`) (F-12)
  - `lint-and-typecheck` (ESLint; `tsc --noEmit` verified locally on `fix/batch-5`), `prisma-validate`, full `test` suite, `build`, `e2e-isolated-postgres` (including `20261218154200_add_user_token_version` and `prisma/seed.ts` F-20)

---

## 1. Executive Summary

- **Verdict**: **NOT READY FOR RELEASE** (awaiting `fix/batch-5` CI verification of Docker/Compose/Migrations/SBOM/Gitleaks/Full Jest/Build and F-08 schema decision)
- **Score**: **95 / 100**
- **Confidence Level**: **Medium** — `npx tsc --noEmit` and all touched unit test suites pass locally on `fix/batch-5`; full ESLint, full Jest suite, `next build`, `npm audit --omit=dev`, `gitleaks`, `docker-smoke`, `prisma/seed.ts` (F-20), and `20261218154200_add_user_token_version` migration remain `NOT VERIFIED` until `fix/batch-5` CI completes.

### Score Calculation
- Base score: **100**
- Deductions:
  - Critical (`0 × 15`): `0`
  - High (`0 × 5`): `0`
  - Medium (`1 × 1`): `-1` (F-08 long-term schema)
  - Low / Accepted Risk (`1 × 1`): `-1` (F-13 CSP `'unsafe-inline'`)
  - Unverified CI / Docker / live seed (`-3`): `-3` (F-11, F-12, F-20 live run, full Jest/build)
- Total: `100 - 5 = 95` → **95 / 100**
- **Remaining Open Issue Counts**:
  - **Critical**: 0
  - **High**: 0
  - **Medium**: 1 (F-08 schema)
  - **Low**: 0
  - **Accepted Risk**: 1 (F-13)
  - **NOT VERIFIED**: CI jobs on `fix/batch-5` (`lint`, full `test`, `build`, `e2e-isolated-postgres`, `docker-smoke`, `sbom`, `secret-scan`, `dependency-audit`)

---

## 2. Feature Inventory Table

| Feature | UI file | API / Action | Validation | Auth / Role check | Tenant (`organizationId`) scoping | DB write | Error state | Status |
|---|---|---|---|---|---|---|---|---|
| Landing & Pilot CTA | `src/app/page.tsx:63`, `src/features/landing/components/RequestPilot.tsx:35` | None (mailto only; backend deferred per `PRODUCT.md:74`) | `pilotSchema` (`RequestPilot.tsx:17`) | Public | N/A | None | Field errors (`RequestPilot.tsx:194`); hides mailto if unset (`src/lib/contact.ts:11`) | **PASS** (N/A for backend) |
| Sign In | `src/features/auth/components/LoginForm.tsx:10` | `src/app/api/auth/[...nextauth]/route.ts:3` | `validateCredentials` (`src/lib/auth.ts:122`) | `CredentialsProvider` + IP/account throttle (`src/lib/auth-config.ts:132`) | From `User.organizationId` (`src/lib/auth.ts:199`) | `lastLoginAt` / `lockedUntil` (`src/lib/auth.ts:189`) | Generic `formError` (`LoginForm.tsx:48`) | **PARTIAL** (non-atomic `failedLoginAttempts`, demo guard relies on `VERCEL_ENV`) |
| Post-login Redirect | `src/features/auth/components/LoginForm.tsx:54` | `src/app/api/auth/post-login/route.ts:5` | `resolvePostLoginRedirect` (`src/lib/safe-redirect.ts:26`) | `getServerSession` (`post-login/route.ts:6`) | N/A | None | Redirects to `/login` (`post-login/route.ts:8`) | **PASS** |
| Register Org & Admin | `src/app/register/page.tsx:8` | `src/app/api/register/route.ts:40` | `registerSchema` (`register/route.ts:12`), `validatePasswordStrength` (`:74`) | Anonymous + fail-closed IP rate limit (`:149`) | Creates new `Organization` (`:93`) | `$transaction` org + `ORG_ADMIN` user (`:92`) | `400`/`409`/`500` JSON + `formError` (`register/page.tsx:125`) | **PARTIAL** (auto-verifies email `:108`; no disable toggle) |
| Email Verification | `src/app/verify-email/` (empty dir) | Not found (searched `src/app/api` via `find`) | Not found | Not found | Not found | Auto-set at signup (`src/app/api/register/route.ts:108`) | None | **FAIL** |
| Password Reset | `src/features/auth/components/ResetPasswordForm.tsx:8` | `src/app/api/password-reset/route.ts:27`, `:107` | `requestResetSchema` (`:18`), `confirmResetSchema` (`:22`) | Anonymous + fail-closed IP rate limit (`:104`, `:182`) | Audit scoped to `user.organizationId` (`:86`, `:169`) | `$transaction` token / password + `session.deleteMany` (`:65`, `:153`) | Normalized `200` / `400` / `500` | **PARTIAL** (active JWTs not revoked on reset) |
| Sign Out | `src/components/ui/Shell.tsx:99` | `src/app/auth-actions.ts:11` | `verifyCsrfAction` (`auth-actions.ts:17`) | Clears Auth.js & legacy cookies (`:29`, `:47`) | N/A | `session.deleteMany` (`:26`) | Inline `role="alert"` (`Shell.tsx:134`) | **PASS** |
| Installer Job List | `src/app/install/page.tsx:24` | Server Component | `pageNum` (`install/page.tsx:26`) | `requireServerInstallerOrAbove` (`:28`) | `organizationId: orgId` + `installerName` (`:57`) | None | Profile incomplete banner (`:39`), `EmptyState` (`:174`) | **PARTIAL** (matches mutable `installerName`) |
| Installer Check Update & Submit Gate | `src/features/installer/components/InstallerJob.tsx:32` | `updateCheck` (`src/app/actions.ts:130`), `submitJob` (`:256`) | `validateCheckPatch` (`:147`), `gateState` (`:315`) | `requireActionInstallerOrAbove` + `verifyJobAssignment` (`:166`, `:273`) | `organizationId: orgId` (`:156`, `:283`) | `$transaction` guarded `updateMany` (`:214`, `:325`) | `errorResult` + `submitMsg` (`InstallerJob.tsx:341`) | **PARTIAL** (`SUBCONTRACTOR_MANAGER` bypasses assignment `:95`) |
| Photo Upload Pipeline | `src/features/installer/components/CheckInputs/PhotoInput.tsx:30` | `upload-authorize` (`:20`), `confirm` (`:11`), `view` (`:8`), `[id]` (`:18`) | `validateFileUpload` (`upload-authorize:75`), magic bytes (`confirm:120`) | `requireCsrf` + `hasInstallerOrAboveRole` + assignment | `organizationId: orgId` on all 4 routes | `PhotoAsset` + `CheckItem` + `AuditLog` | `400`/`401`/`403`/`404`/`409`/`422`/`503` + UI states | **PARTIAL** (hardcoded R2 endpoint `src/lib/storage.ts:19`) |
| Ops Dashboard & Scorecards | `src/app/ops/page.tsx:40`, `OpsJobsTable.tsx:73`, `ScorecardTable.tsx:20` | `getOpsPortfolioAggregates` (`src/lib/ops-queries.ts:35`) | `parseFilter` (`ops/page.tsx:35`), `page` (`:55`) | `requireServerOpsOrAdmin` (`ops/page.tsx:49`) | `organizationId: orgId` (`ops/page.tsx:59`, `ops-queries.ts:59`) | None | `EmptyState` (`ops/page.tsx:257`, `:288`) | **PASS** |
| Ops Verify / Request Rework | `src/features/ops/components/OpsJobActions.tsx:10` | `verifyJob` (`src/app/actions.ts:375`), `requestRework` (`:484`) | `gateState` (`:430`), `validateReason` (`:497`) | `requireActionOpsOrAdmin` (`:384`, `:493`) | `organizationId: orgId` (`:396`, `:507`) | `$transaction` guarded `updateMany` + `visit.create` | Inline `role="alert"` (`OpsJobActions.tsx:30`) | **PASS** |
| Create Job / Subcontractor / Team | `CreateJobModal.tsx:25`, `CreateSubcontractorModal.tsx:9`, `CreateTeamMemberModal.tsx:10` | `createJob` (`:635`), `createSubcontractor` (`:801`), `createTeamMember` (`:893`) | Zod schemas (`:587`, `:783`, `:870`) | `requireActionOpsOrAdmin` / `requireActionRole` (`:904`) | `organizationId: orgId` (`:655`, `:824`, `:933`) | `job.create`, `subcontractor.create`, `user.create` | Modal `role="alert"` banners | **PASS** |
| Cleanup Cron | N/A | `src/app/api/internal/cleanup/route.ts:26` | Bearer / header secret (`:14`) | `isAuthorized` (`:14`) | Cross-org cleanup | `reconcilePhotoOrphans` + `pruneRateLimitCounters` (`:39`) | `401` / `500` / `503` | **PARTIAL** (non-constant-time `===` `:23`; Vercel-only cron) |
| Demo Seed Endpoint | N/A | `src/app/api/seed/route.ts:28` | `isDemoMode()` (`:29`) | `requireCsrf` (`:36`) + Bearer or admin (`:39`) | Demo org only | `ensureDemoSeed` (`:52`) | `401`/`403`/`500` | **PARTIAL** (only blocks `VERCEL_ENV=production`, not generic `NODE_ENV=production`) |
| Health / Liveness / Readiness | N/A | `health/route.ts:11`, `healthz/route.ts:9`, `readyz/route.ts:10` | `withRateLimit` | Public | None | Read-only `SELECT 1` | `503` on DB error | **PASS** |
| GDPR Export / Deletion / Retention | Not found | Not found (searched `src/app/api`, `src/app/actions.ts`) | Not found | Not found | Not found | None | None | **FAIL** |

---

## 3. Findings Table

| ID | Category | Check | Status | Severity | Evidence | Exact fix |
|---|---|---|---|---|---|---|
| F-01 | A / D | Email verification flow | **FAIL** | **High** | `src/app/verify-email/` (empty), `src/app/api/register/route.ts:108`, `src/app/actions.ts:935` | Add `src/app/api/verify-email/route.ts` + `src/app/verify-email/page.tsx` using hashed `VerificationToken` (`prisma/schema.prisma:130`), send verification email via `src/lib/email.ts`, and gate `PENDING_VERIFICATION` users (with config flag `REQUIRE_EMAIL_VERIFICATION` defaulting `true` when email is configured). |
| F-02 | C / L | Generic S3-compatible storage | **FAIL** | **High** | `src/lib/storage.ts:19`, `next.config.ts:4`, `scripts/r2-live-verify.ts:65` | Add `S3_ENDPOINT`, `S3_REGION` (default `auto`), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`, `S3_FORCE_PATH_STYLE` with fallback to `R2_*` env vars, and include `S3_ENDPOINT` origin in `next.config.ts` CSP `img-src` and `connect-src`. |
| F-03 | E / L | Non-Vercel production & seed guards | **FAIL** | **High** | `src/lib/demo-seed.ts:69`, `src/lib/db-safety.ts:47`, `src/app/api/seed/route.ts:29`, `src/lib/env.ts:13`, `src/lib/auth-config.ts:70`, `src/lib/auth.ts:144` | Replace `VERCEL_ENV === "production"` checks with a shared `isProductionDeployment()` helper checking `NODE_ENV === "production" \|\| VERCEL_ENV === "production"` (unless explicit `ALLOW_DEMO_MODE=true` is opted in for staging demos), and enforce `env.ts` production checks for self-hosted `NODE_ENV=production`. |
| F-04 | D / K | GDPR export, erasure, retention & policy accuracy | **FAIL** | **High** | `src/app/privacy/page.tsx:42`, `src/app/privacy/page.tsx:75`, `src/app/terms/page.tsx:32`, `src/lib/audit.ts:101` | Implement authenticated GDPR data export (`/api/account/export`) and account/org deletion (`/api/account/delete` or admin action), add configurable retention pruning (`PHOTO_RETENTION_DAYS`, `AUDIT_LOG_RETENTION_DAYS`) in cleanup, and make privacy/terms contact/entity configurable via env vars while aligning cookie/IP claims with code. |
| F-05 | D | JWT revocation on password reset | **FAIL** | **High** | `src/lib/auth-config.ts:52`, `src/app/api/password-reset/route.ts:163`, `src/lib/server-auth.ts:24` | Add `tokenVersion Int @default(0)` (or `passwordChangedAt DateTime?`) on `User`, store `tokenVersion` in JWT (`auth-config.ts:166`), increment it on password reset (`password-reset/route.ts:154`), and reject mismatched tokens in `getServerSession` (`server-auth.ts:33`). |
| F-06 | L | Registration enable/disable toggle | **FAIL** | **High** | `src/app/api/register/route.ts:40`, `src/app/register/page.tsx:8` | Gate `POST /api/register` and `/register` UI behind `ALLOW_PUBLIC_REGISTRATION` (default `true` for SaaS/demo, `false` for private self-hosted deployments). |
| F-07 | D | Non-atomic `failedLoginAttempts` increment | **PARTIAL** | **Medium** | `src/lib/auth.ts:204`, `src/lib/auth.ts:211` | Use atomic `prisma.user.update({ data: { failedLoginAttempts: { increment: 1 } } })` and set `lockedUntil` conditionally when `updated.failedLoginAttempts >= 5`. |
| F-08 | D | `SUBCONTRACTOR_MANAGER` cross-subcontractor access & `installerName` matching | **FAIL** | **High** | `src/app/actions.ts:95`, `src/app/api/photos/view/route.ts:57`, `src/app/actions.ts:110`, `src/app/install/page.tsx:57` | `SUBCONTRACTOR_MANAGER` bypasses `verifyJobAssignment` (`actions.ts:95`) and `canViewAll` (`photos/view/route.ts:57`), allowing one subcontractor manager to read photos and modify/submit another subcontractor's jobs in the same org. Immediate fix: remove `SUBCONTRACTOR_MANAGER` from those bypasses (or add `User.subcontractorId` FK in a schema migration); also migrate `installerName` string matching to `installerId` FK. |
| F-09 | I | `NEXT_PUBLIC_ERROR_TRACKING_URL` Sentry mismatch | **PARTIAL** | **Medium** | `src/lib/monitoring.ts:32`, `.env.example:20` | Document generic JSON webhook contract in `.env.example` (remove misleading Sentry DSN example) or integrate `@sentry/nextjs` when `SENTRY_DSN` is set. |
| F-10 | D | Timing-unsafe cron secret comparison | **PARTIAL** | **Medium** | `src/app/api/internal/cleanup/route.ts:23` | Replace `provided === CRON_SECRET` with `timingSafeEqual` (matching `src/app/api/seed/route.ts:25`). |
| F-11 | L | Missing Docker, compose, and cron alternative | **FAIL** | **Medium** | `vercel.json:3`, `git ls-files` (no `Dockerfile`, `docker-compose.yml`) | Add multi-stage non-root `Dockerfile`, `docker-compose.yml` (app + Postgres + MinIO + cron sidecar calling `/api/internal/cleanup`), and self-host docs in `README.md`. |
| F-12 | L | Missing OSS governance & CI security gates | **FAIL** | **Medium** | `.github/workflows/ci.yml:1`, `git ls-files` | Add `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/dependabot.yml`, and `gitleaks` + `npm audit` CI jobs. |
| F-13 | D | CSP uses `'unsafe-inline'` for scripts/styles | **PARTIAL** | **Low** | `next.config.ts:26`, `next.config.ts:27` | Keep `'unsafe-inline'` for Tailwind styles if needed, or adopt Next.js nonce-based CSP in `src/proxy.ts` for `script-src`. |
| F-14 | L | Pilot CTA not configurable for self-hosters | **PARTIAL** | **Low** | `src/app/page.tsx:273`, `src/features/landing/components/RequestPilot.tsx:35` | Add `NEXT_PUBLIC_SHOW_PILOT_CTA` env flag (default `true`) to hide pilot/demo marketing sections on private self-hosted instances. |
| F-15 | C / I | `/api/health` exposes `capabilities` & `commitSha` unauthenticated | **PARTIAL** | **Low** | `src/app/api/health/route.ts:38`, `src/app/api/health/route.ts:39` | Keep `/api/healthz` and `/api/readyz` minimal; optionally gate detailed `capabilities` on a bearer token or `NODE_ENV !== "production"`. |
| F-16 | K | `DEPLOY.md` references removed Stripe CSP | **PARTIAL** | **Low** | `DEPLOY.md:408` | Remove `https://js.stripe.com` from `DEPLOY.md:408` to match `next.config.ts:26`. |
| F-17 | A / L | Hardcoded English in `shell-copy.ts` / `error-copy.ts` | **PARTIAL** | **Low** | `src/lib/shell-copy.ts:13`, `src/lib/error-copy.ts:12`, `src/lib/de.ts:2` | Clean up unused `de` dead code or implement real `NEXT_PUBLIC_LOCALE` selection. |
| F-18 | L | `README.md` missing self-host & upgrade/migration guide | **PARTIAL** | **Low** | `README.md:91` | Add Docker/self-hosting section, full env var reference, and upgrade/rollback (`prisma migrate deploy`) guide. |
| F-19 | D / E | `DemoAccounts.tsx` on `/login` exposed in non-Vercel production | **PARTIAL** | **Medium** | `src/features/auth/components/DemoAccounts.tsx:11`, `src/app/login/page.tsx:14`, `src/lib/demo-seed.ts:69` | Resolved by F-03: ensure `isDemoMode()` returns `false` whenever `NODE_ENV === "production"`, hiding `DemoAccounts` from `/login` in self-hosted production. |
| F-20 | E / L | Hardcoded demo password `"DemoPass123!"` in `prisma/seed.ts` | **PARTIAL** | **Medium** | `prisma/seed.ts:100`, `prisma/seed.ts:109` | Read `process.env.DEMO_PASSWORD` (matching `src/lib/demo-seed.ts:99`) or require explicit env var when seeding non-local targets. |
| F-21 | D / K | Hardcoded placeholder email `privacy@firstfix.internal` & entity | **FAIL** | **Medium** | `src/app/privacy/page.tsx:75`, `src/app/terms/page.tsx:32`, `src/app/terms/page.tsx:35` | Replace `.internal` and hardcoded company info with configurable env vars (e.g. `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_LEGAL_ENTITY_NAME`) or honest self-hoster notice. |
| F-22 | A / J | `RequestPilot` form shows green success when no backend/email is configured | **PARTIAL** | **Low** | `src/features/landing/components/RequestPilot.tsx:118`, `src/features/landing/components/RequestPilot.tsx:123`, `src/features/landing/components/RequestPilot.tsx:306` | When `contactEmail` is null, hide the form or clearly state that no message was sent (instead of showing a green "Pilot brief prepared" confirmation). |

---

## 4. Launch Blockers (All Critical & High)
1. **F-01 (High)**: Email verification is unimplemented (`src/app/verify-email/` is empty; `register/route.ts:108` auto-verifies).
2. **F-02 (High)**: Storage is hardcoded to Cloudflare R2 (`src/lib/storage.ts:19`), blocking MinIO / AWS S3 self-hosting.
3. **F-03 (High)**: Production & destructive-seed safety guards rely on `VERCEL_ENV === "production"` (`src/lib/demo-seed.ts:69`, `src/lib/db-safety.ts:47`, `src/app/api/seed/route.ts:29`), leaving self-hosted `NODE_ENV=production` deployments unprotected.
4. **F-04 (High)**: GDPR data export, user/org deletion, configurable retention, and accurate Privacy/Terms disclosures are missing (`src/app/privacy/page.tsx:75`).
5. **F-05 (High)**: Password reset (`src/app/api/password-reset/route.ts:163`) does not revoke active Auth.js JWTs (`src/lib/auth-config.ts:52`).
6. **F-06 (High)**: Public self-registration (`src/app/api/register/route.ts:40`) cannot be disabled via configuration for private company deployments.
7. **F-08 (High)**: `SUBCONTRACTOR_MANAGER` bypasses `verifyJobAssignment` (`src/app/actions.ts:95`) and `photos/view` (`src/app/api/photos/view/route.ts:57`), allowing cross-subcontractor read/write within an organization.

---

## 5. Post-Launch Improvements (Medium & Low)
- **Medium**: F-07 (atomic `failedLoginAttempts`), F-08 (`SUBCONTRACTOR_MANAGER` scoping & `installerId` FK), F-09 (`monitoring.ts` Sentry/webhook format), F-10 (`timingSafeEqual` on `/api/internal/cleanup`), F-11 (`Dockerfile`, `docker-compose.yml`, cron alternative), F-12 (OSS governance files & CI `gitleaks`/`npm audit`).
- **Low**: F-13 (nonce CSP), F-14 (configurable pilot CTA), F-15 (minimize `/api/health` public output), F-16 (`DEPLOY.md` Stripe doc cleanup), F-17 (locale cleanup), F-18 (`README.md` self-host/upgrade guide).

---

## 6. NOT VERIFIED List (Tier 1 / Tier 2 — Not Run Locally for Resource Safety)

| Check | Status | Exact command for CI / stronger machine |
|---|---|---|
| ESLint | **NOT VERIFIED** | `npx eslint .` (CI job `lint-and-typecheck` in `.github/workflows/ci.yml:44`) |
| TypeScript Typecheck | **NOT VERIFIED** | `npx tsc --noEmit` (CI job `lint-and-typecheck` in `.github/workflows/ci.yml:48`) |
| Unit Test Suite | **NOT VERIFIED** | `npx jest --verbose --testPathIgnorePatterns="ci-postgres-coverage"` (CI job `test` in `.github/workflows/ci.yml:101`) |
| Real-Postgres Integration Tests | **NOT VERIFIED** | `npx jest src/app/ci-postgres-coverage.test.ts --verbose --runInBand` (CI job `e2e-isolated-postgres` in `.github/workflows/ci.yml:231`) |
| Production Build | **NOT VERIFIED** | `NEXT_WEBPACK=1 npm run build` (CI job `build` in `.github/workflows/ci.yml:134`) |
| Dependency Vulnerability Audit | **NOT VERIFIED** | `npm audit --omit=dev` |
| Full Git History Secret Scan | **NOT VERIFIED** | `gitleaks detect --source . --verbose` (add to `.github/workflows/ci.yml`) |
| Fresh-Clone Setup Test | **NOT VERIFIED** | Clone repo, `cp .env.example .env`, `npm ci`, `npm run db:migrate:dev`, `npm run db:seed`, `npm run build` |

---

## 7. Fix Plan (Ordered Batches)

- **Batch 1 — Self-Host & Security Foundations (No schema change)**:
  - Fix **F-03** (`isProductionDeployment()` replacing `VERCEL_ENV`-only checks in `env.ts`, `db-safety.ts`, `demo-seed.ts`, `auth-config.ts`, `auth.ts`, `api/seed/route.ts`).
  - Fix **F-02** (Generic S3-compatible endpoint/region/path-style in `src/lib/storage.ts`, `next.config.ts`, `scripts/r2-live-verify.ts`).
  - Fix **F-06** (`ALLOW_PUBLIC_REGISTRATION` toggle in `api/register/route.ts` & `register/page.tsx`).
  - Fix **F-10** (`timingSafeEqual` in `api/internal/cleanup/route.ts`).
  - *Dependencies*: None. *Risk*: Low–Medium (test existing `db-safety.test.ts`, `demo-mode-security.test.ts`, `storage-errors.test.ts` via Tier 1 single-file Jest).

- **Batch 2 — Auth & Email Verification (Requires DB schema change: `tokenVersion` on `User` — will ask before modifying schema)**:
  - Fix **F-05** (`tokenVersion` on `User` + JWT/session invalidation on password reset).
  - Fix **F-01** (`/verify-email` page + `/api/verify-email` route + `sendVerificationEmail` in `src/lib/email.ts`).
  - Fix **F-07** (atomic `failedLoginAttempts` increment).
  - *Dependencies*: Schema migration approval from user. *Risk*: Medium (touches auth & registration flows).

- **Batch 3 — GDPR Compliance & Authorization Hardening (Optional schema change for `installerId` / `subcontractorId` — will ask first)**:
  - Fix **F-04** (GDPR data export, account/org deletion, configurable photo/audit retention, accurate & configurable Privacy/Terms pages).
  - Fix **F-08** (`SUBCONTRACTOR_MANAGER` scoping & `installerId` FK).
  - *Dependencies*: User decision on retention defaults & schema changes. *Risk*: Medium–High (destructive account/org delete must be carefully guarded).

- **Batch 4 — Open-Source, Docker & Polish**:
  - Fix **F-11** (`Dockerfile`, `docker-compose.yml`, cron sidecar).
  - Fix **F-12** (`CODE_OF_CONDUCT.md`, `CHANGELOG.md`, issue/PR templates, `dependabot.yml`, `gitleaks` CI).
  - Fix **F-09, F-14, F-15, F-16, F-17, F-18** (monitoring docs, configurable pilot CTA, `DEPLOY.md` & `README.md` updates).
  - *Dependencies*: Batches 1–3. *Risk*: Low.
