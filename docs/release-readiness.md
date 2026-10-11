# FirstFix — Release Readiness (Phase 7.12, canonical)

Labels: VERIFIED · NOT VERIFIED · BLOCKED · OWNER DECISION REQUIRED.
"VERIFIED" means proven by the automated suite and/or the named live
evidence in the same row. Phase 7.12 CI executed real PostgreSQL coverage on
the disposable CI service; nothing in this workstream was executed against
Production. Current operating constraint (owner-approved): ₹0 spending, R2
remains disabled.

## Hardening phases and verification evidence

| Phase | Scope | Status |
|---|---|---|
| 7.1 | Unified Auth.js session for job mutations + audit attribution | VERIFIED COMPLETE |
| 7.2 | Installer organization isolation (list + assignment) | VERIFIED COMPLETE |
| 7.3 | Seed production-safety guards + explicit migration strategy | VERIFIED COMPLETE |
| 7.4 | Idempotent submissions, atomic transitions, gate revalidation | VERIFIED COMPLETE |
| 7.5 | Authoritative editable statuses, photo hydration, photo retry/error handling | VERIFIED COMPLETE |
| 7.6 | Lockout, logout CSRF, role gates, registration privilege, Auth.js config, mutation/view throttling, camera policy | VERIFIED COMPLETE |
| 7.7 | Audit request context + minimization, anonymous auth-event rows, privacy decisions doc, Preview restore-drill doc | VERIFIED COMPLETE |
| 7.8 | Isolated PostgreSQL E2E CI job | VERIFIED — first green run `38121385186` on `1fecdbc` (E2E job 2m17s, layout suite green) |
| 7.12 | Real-database CI coverage + build metadata | VERIFIED — `src/app/ci-postgres-coverage.test.ts` 25/25 on disposable PG in CI (4 guard + 21 real: auth, cross-org, gate/transitions, server-action E2E, R2-disabled safety); unit job ignores that file and passes 309/309 incl. `build-info` 9/9; `/api/health` exposes `version` + short `commitSha` only (never full SHA/secrets) |

## Operating constraint (approved): R2-disabled testing mode

- Spending: ₹0. R2 stays disabled; no paid service is configured.
- Effect: photo upload/view/confirm answer honest 503/`disabled` states;
  German disabled messaging never implies an upload is running; PENDING
  photos fail the verification gate (owner-verified by screenshots for
  `PNZ-BE-1013`, CI-pinned on real rows).
- Consequence: jobs requiring photos **cannot be completed** until a
  supported storage decision is made. This mode supports auth/isolation/
  gate/seed/migration/CI verification, not real photo uploads. This is not
  production-launch approval.

## Live-environment checks

- VERIFIED (owner evidence): Preview health `healthy`, `version: 1fecdbc`,
  `commitSha: 1fecdbc` on deployment for `1fecdbc`; R2-disabled UI + reload
  gate-fail for `PNZ-BE-1013` (screenshots).
- BLOCKED (agent, Vercel SSO): agent fetch of Preview `/api/health` and
  `/install` returns the Vercel login redirect; no bypass attempted.
- NOT VERIFIED: Preview login/logout session smoke, cross-org attempt,
  full edit → submit → verify/rework loop in Preview, controlled Preview
  migration `migrate:status`, Preview restore drill, production rollback
  rehearsal, real R2 flows (intentionally out of scope under ₹0).

## Configuration state

- Migrations: PARTIALLY IMPLEMENTED — strategy is explicit and controlled
  (never in build; `prisma generate && next build` everywhere), but no
  migration has been applied from this workstream.
- Seed protection: VERIFIED COMPLETE — workflow fail-closed check + npm
  `db-guard` + in-seed assertion; production always refused. Demo
  credentials remain published in README by design (local-only, production
  seeding blocked); treat any shared-environment exposure as rotate-immediately.
- Photos with R2 disabled: PARTIALLY IMPLEMENTED — upload/view paths answer
  honest 503/unavailable states and the UI hides capture; there is no photo
  durability story until the R2 planning in DEPLOY.md is done.
- Monitoring: VERIFIED (code) / NOT VERIFIED (prod wiring) — `reportError`
  hook on audit/auth failures; sanitized `/api/health` probe. Zero-cost
  checklist (free only, no activation here): Vercel function + deploy logs,
  Neon dashboard (CPU/connections/storage), uptime check on `/api/health`
  expecting `healthy` + matching `version`/`commitSha`, alert on 503 or
  Neon >80% limits. No external tracker configured.

## Privacy decisions (OWNER DECISION REQUIRED — not decided here)

Per `docs/privacy-data-lifecycle.md`. Recommended safe defaults for an
R2-disabled initial release are marked [RECOMMENDED]; owner must confirm.

- User-data export: [A] no export feature (launch without it) [RECOMMENDED
  for now] vs [B] JSON export with verified identity, no photos first.
  Consequence of A: manual operator handling of requests; of B: new
  scoped API + identity proofing work.
- Deletion/erasure: [A] deactivation-only via `User.status='INACTIVE'` +
  session revoke (supported today) [RECOMMENDED for now] vs [B] per-user
  anonymization vs [C] org-cascade delete (destroys audit — requires
  anonymized-audit-extract rule first). Do not ship B/C until rules defined.
- Retention: [A] keep indefinitely except Auth.js session expiry (30d/1y)
  + reset tokens (1h) [RECOMMENDED interim, recorded] vs [B] per-class
  windows + consent records with counsel. Consequence of A: unbounded
  growth; of B: cleanup jobs + legal review.
- Consent/photos: [A] R2-disabled launch collects no new photo bytes
  (references/metadata only, 10-min view URLs, nothing in audit/logs)
  [RECOMMENDED] vs [B] real-photo collection only after R2 durability +
  consent wording approved.
- Account deactivation via `INACTIVE` status is VERIFIED and acceptable as
  the initial-release path.

## Known audit/security limitations (accepted, documented)

- No audit rows for login successes/failures (covered by login-throttle
  counters + `failedLoginAttempts`/`lockedUntil`) or for authorization
  denials and gate rejections (kept out deliberately to avoid scan-noise;
  visible via monitoring/rate-limit telemetry). The no-audit-on-failure
  contract is pinned by tests.
- Unknown-email password-reset requests are unaudited by design
  (unscopable + enumeration-safe).
- Mutations fail closed on throttle-backend outage; API reads fail open with
  `X-RateLimit-Backend: unverified` except sensitive fail-closed routes.
- `x-forwarded-for` is advisory outside a trusted edge; the resolver prefers
  edge-overwritten `x-real-ip` (Vercel).

## Release/rollback checklist (dependency order; owner actions marked)

1. OWNER (browser, Vercel-authed): Preview smoke — login/logout, one
   cross-org attempt, one edit → submit → verify/rework loop; record
   results. (Agent BLOCKED by SSO.)
2. OWNER (approved DB op): controlled Preview migration — metadata-only
   target check (`SELECT current_database(), inet_server_addr();`, must be
   Preview branch, never production), then `migrate:status` →
   `migrate:deploy` → `migrate:status` ("up to date!") + `prisma validate`.
3. OWNER (approved drill): Preview restore + rollback rehearsal per
   `DEPLOY.md §8` on the disposable Preview branch only — record pre/post
   `Job`/`PhotoAsset` counts, health, login/reads, `migrate:status`, audit
   window; verify Vercel previous-deployment redeploy path; tear down
   throwaway branches and restore Preview env vars. Required evidence:
   timestamps, branch ids, counts, health payload (`version`/`commitSha`),
   cron/manual-route 401/200, teardown confirmation.
4. OWNER: privacy selections above (export/deletion/retention/consent);
   minimum for launch is deactivation-only + no export/delete features.
5. OWNER: R2 decision — stay R2-disabled (photo jobs blocked, honest UI)
   or complete R2 planning (versioning/replicated bucket, TEST-bucket
   rehearsal) before real photos. No R2 change under ₹0.
6. OWNER: production migration + deploy only after 1–5 green; use
   `DIRECT_DATABASE_URL` controlled flow, never build-time migrate; keep
   Vercel Deployment Protection unchanged.

## Blockers before an approved controlled release (residual)

1. Preview smoke set (item 1) recorded.
2. Controlled Preview migration evidence (item 2) recorded.
3. Privacy selections (item 4) recorded; no delete/export code until then.
4. R2-disabled launch acknowledged OR R2 planning complete (item 5).
5. Preview restore + rollback rehearsal evidence (item 3) recorded.
