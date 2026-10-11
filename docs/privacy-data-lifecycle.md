# FirstFix — Privacy & Data Lifecycle (Phase 7.7)

Status labels used below: SUPPORTED (works today), DECISION NEEDED (requires
an owner call — no guessing here), NOT VERIFIED (untested against live data).

## Data inventory (PII-bearing)

| Data | Where | Notes |
|------|-------|-------|
| User identity (name, email, password hash) | `User` | Passwords bcrypt-hashed; never in audit rows, logs or responses |
| Installer display names | `Job.installerName` | Free-text assignment key, visible within the org |
| Building addresses | `Building` | Street/city/postal, org-scoped |
| Check contents (readings, photo bytes/references) | `CheckItem`, `PhotoAsset` | Photo binaries live in R2 (currently disabled); DB holds references + metadata |
| Auth/session artifacts | `Session`, `Account`, `VerificationToken` | Single-use reset tokens expire after 1 hour |
| Operational history | `Visit`, `AuditLog` | Append-only evidence (see retention) |

Audit minimization (enforced in code, pinned by `audit-privacy.test.ts`):
anonymous auth events record ids only; check-update rows record field names
and sizes, never photo bytes or values; photo confirm/delete/recovery rows
record ids and validated descriptors, never storage object keys; request IP
comes from the trusted-proxy-aware resolver and `unknown` is omitted;
correlation ids are sanitized-or-minted.

## Account deactivation — SUPPORTED

`UserStatus` includes `INACTIVE` (plus `PENDING_VERIFICATION`, `LOCKED`),
and every session helper rejects non-`ACTIVE` users (`getServerSession`
returns null; `validateCredentials` returns null). Deactivating an account is
therefore: set `User.status = 'INACTIVE'` (and optionally
`prisma.session.deleteMany({ where: { userId } })` to end live sessions, as
the password-reset flow already does). No code change was needed; no admin UI
exists yet — deactivation today is a direct, audited database operation by an
operator, never a self-service action.

## User-data export — DECISION NEEDED

No export path exists. The product model supports it (all personal data is
reachable from `User.id` via org-scoped relations), but format (JSON/PDF?),
delivery channel, identity verification for the requester, and whether photos
are included all need owner decisions before implementation.

## Deletion / erasure — DECISION NEEDED (do not improvise)

- `Organization` cascades to users, jobs, photos, buildings, subcontractors
  and audit logs at the database level. Deleting an organization therefore
  destroys its audit history too — that coupling must be decided explicitly
  (e.g. retain anonymized audit extracts) before any delete feature ships.
- `User` deletion cascades sessions/accounts but `SetNull`s photo/job
  references, leaving orphaned operational rows. Per-user erasure needs a
  defined anonymization-vs-deletion rule per table — owner decision.
- No deletion UI or API exists today, and none was added in this phase:
  a destructive cascade without analyzed dependencies is worse than none.

## Retention enforcement — DECISION NEEDED

No retention periods are configured anywhere (sessions expire via Auth.js
`maxAge`; reset tokens after 1 hour; everything else is kept indefinitely).
Retention windows per data class, consent records, and lawful basis are owner
(and counsel) decisions — recorded here as open, not guessed.

## Photos stay private

R2 remains disabled. Photo binaries never enter the database (references and
validation metadata only), presigned view URLs expire after 10 minutes, and
no photo bytes, object keys or signed URLs appear in audit rows, logs or
error responses (pinned by hydration/route regression tests).
