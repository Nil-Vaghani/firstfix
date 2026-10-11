# FirstFix — Release Readiness (Phase 7.8)

Labels: VERIFIED COMPLETE · PARTIALLY IMPLEMENTED · MISSING · NOT VERIFIED.
"Verified" below means proven by the automated suite (mocked unit/config
tests) unless a check explicitly names a live environment. Nothing in Phases
7.1–7.8 was ever executed against Preview or Production.

## Hardening phases (mocked verification)

| Phase | Scope | Status |
|---|---|---|
| 7.1 | Unified Auth.js session for job mutations + audit attribution | VERIFIED COMPLETE |
| 7.2 | Installer organization isolation (list + assignment) | VERIFIED COMPLETE |
| 7.3 | Seed production-safety guards + explicit migration strategy | VERIFIED COMPLETE |
| 7.4 | Idempotent submissions, atomic transitions, gate revalidation | VERIFIED COMPLETE |
| 7.5 | Authoritative editable statuses, photo hydration, photo retry/error handling | VERIFIED COMPLETE |
| 7.6 | Lockout, logout CSRF, role gates, registration privilege, Auth.js config, mutation/view throttling, camera policy | VERIFIED COMPLETE |
| 7.7 | Audit request context + minimization, anonymous auth-event rows, privacy decisions doc, Preview restore-drill doc | VERIFIED COMPLETE |
| 7.8 | Isolated PostgreSQL E2E CI job | PARTIALLY IMPLEMENTED — workflow added and validated by inspection (YAML parse, guard logic, seed-guard verdict, fixture determinism); never executed (no database operations are permitted outside that CI service, and no local Postgres daemon is up) |

## Live-environment checks (all NOT VERIFIED)

- Preview authentication smoke (login, session, logout).
- Preview organization-isolation smoke (cross-org access attempts).
- Preview job-lifecycle smoke (edit → submit → verify / rework loop).
- Preview migration dry-run against the Preview branch (controlled procedure in DEPLOY.md).
- Preview restore drill (procedure in DEPLOY.md §8, marked NOT VERIFIED).
- Real-browser E2E (layout suite passes only in CI with the 7.8 job; never run here).
- Real R2 photo flows (R2 intentionally disabled throughout).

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
- Monitoring: PARTIALLY IMPLEMENTED — `reportError` hook on audit/auth
  failures; no external service configured (out of scope by constraint).

## Privacy decisions still requiring owner approval (MISSING)

Per `docs/privacy-data-lifecycle.md`: user-data export (format, channel,
identity proof, photo inclusion), deletion/erasure rules (org-cascade vs
audit retention, per-user anonymization), retention periods, consent records
and lawful basis. Account deactivation via `INACTIVE` status is supported.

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

## Blockers before an approved controlled release

1. Run the 7.8 E2E job in CI (first green run still pending) and keep it green.
2. Execute the Preview smoke set above with explicit authorization; record results.
3. Run the controlled Preview migration once; record `migrate:status` output.
4. Decide the privacy items above; do not ship deletion/export features until then.
5. Complete R2 planning (versioning/backup, restore rehearsal on the TEST
   bucket) before storing real photos.
6. Perform the Preview restore drill with authorization; flip its label only then.
