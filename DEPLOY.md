# FirstFix — Deploy to Production (Vercel + Neon PostgreSQL)

This guide covers the production-ready deployment workflow using Neon PostgreSQL and Vercel.

## Architecture Overview

- **Application**: Next.js 16 (App Router) on Vercel
- **Database**: Neon PostgreSQL (serverless, auto-scaling)
- **ORM**: Prisma 6 with Prisma Migrate
- **Connection Pooling**: Neon's built-in PgBouncer (pooled connection string)
- **Migrations**: Prisma Migrate (`prisma migrate deploy`)

## 1. Create Neon PostgreSQL Database

1. Go to https://neon.tech → Sign up → **New Project**
2. Choose region close to your Vercel deployment (e.g., `us-east-1` for US East)
3. Copy **two** connection strings:
   - **Pooled connection** (for application runtime) — uses PgBouncer
   - **Direct connection** (for migrations) — bypasses pooler
4. Enable **Autoscaling** for production workloads

## 2. Configure Environment Variables

### Vercel Environment Variables (Project Settings → Environment Variables)

| Variable | Target | Description |
|----------|--------|-------------|
| `DATABASE_URL` | All | **Pooled** Neon connection string |
| `DIRECT_DATABASE_URL` | Build/Production | **Direct** Neon connection string (for migrations) |
| `NEXTAUTH_SECRET` | All | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | All | Production URL (e.g., `https://firstfix.vercel.app`) |
| `NEXT_PUBLIC_APP_URL` | All | Same as `NEXTAUTH_URL` |
| `RESEND_API_KEY` | Production | For password reset emails (optional) |
| `FROM_EMAIL` | Production | Sender email for auth emails (optional) |
| `NEXT_PUBLIC_ERROR_TRACKING_URL` | All | Optional JSON webhook endpoint (`POST { message, context, timestamp }`; use `ERROR_TRACKING_URL` for server-only) |
| `ALLOW_PUBLIC_REGISTRATION` | All | Set `"true"` for public org sign-up; defaults to `"false"` in production (first-org bootstrap still allowed when 0 orgs exist) |

**Never commit `.env` files.** Use Vercel's encrypted environment variable storage.

## 3. Local Development Setup

```bash
# Clone and install
git clone <repo>
cd firstfix
npm install

# Create local .env (use a local PostgreSQL or Neon dev branch)
cp .env.example .env
# Edit .env with your local DATABASE_URL

# Run migrations and seed
npm run db:migrate:dev    # Creates/applies migrations locally
npm run db:seed           # Loads demo data
npm run dev               # Start dev server
```

### Using Neon Dev Branches (Recommended)

Instead of local PostgreSQL, use a Neon **dev branch** for true parity:

1. In Neon Console → Branches → **New Branch** (from main/production)
2. Copy the branch's pooled connection string
3. Use it as `DATABASE_URL` in local `.env`
4. Changes to schema → `npm run db:migrate:dev` → creates migration files
5. Push to Git → Vercel Preview Deployment uses same branch

## 4. Migration Workflow

### Development (Local + Neon Dev Branch)

```bash
# After schema changes
npm run db:migrate:dev --name descriptive_name
# This: creates migration SQL, applies to dev DB, generates Prisma Client

# If you need to reset local DB completely
npm run db:reset
# This: prisma migrate reset --force + seed
```

### Production and Preview migration policy (explicit)

| Environment | Database | How migrations are applied |
|-------------|----------|----------------------------|
| Preview | Dedicated Neon Preview branch (never production credentials) | Controlled manual run of `npm run db:migrate:deploy` against the Preview branch, then deploy the app. |
| Production | Production Neon branch | Controlled manual run of `npm run db:migrate:deploy` with `DIRECT_DATABASE_URL`, then deploy the app. |

**Never auto-migrate in the build.** The Vercel build command for every
environment is:

```
prisma generate && next build
```

Do NOT prepend `prisma migrate deploy` to the build command. Automatic
migration-on-deploy applies unreviewed schema changes to live databases with
no verification gate: a bad migration ships together with the code that
depends on it, and a failed deploy leaves schema and code out of sync. The
controlled workflow below keeps the two steps separable and verifiable.

Controlled migration procedure (Preview and Production — same steps, different
target):

```bash
# 1. Confirm the target is the intended NON-production (Preview) or the
#    intended production database, using metadata only (never print the URL):
#    SELECT current_database(), inet_server_addr();
npm run db:migrate:status   # review pending migrations first
# 2. Apply pending migrations only (idempotent, never db push):
npm run db:migrate:deploy
# 3. Confirm:
npm run db:migrate:status   # expect "Database schema is up to date!"
npx prisma validate
# 4. Only then deploy the application build.
```

Forbidden against Preview and Production alike:

- `prisma db push` (bypasses the migration history; can drop data) — the
  `db:push` npm script is guarded and refuses non-local targets.
- `prisma migrate reset` / `npm run db:reset` — destructive by design; the
  npm script is guarded and refuses non-local targets without explicit opt-in.
- `npm run db:seed` outside a verified disposable database — the seed wipes
  every table first; the seed itself refuses production targets. Never set
  `ALLOW_DEMO_SEED=true` in production (Vercel production is refused
  regardless).

### Manual Production Migration (controlled — the only supported path)

```bash
# From local machine with DIRECT_DATABASE_URL set
export DIRECT_DATABASE_URL="<neon-direct-connection-string>"
npm run db:migrate:deploy
```

## 5. Build & Deploy Configuration

### Vercel Project Settings

- **Framework Preset**: Next.js
- **Build Command**: `prisma generate && next build` (migrations are applied
  separately via the controlled procedure in §4 — never in the build)
- **Install Command**: `npm install` (runs `postinstall: prisma generate` automatically)
- **Output Directory**: `.next` (default)

### Required Vercel Environment Variables

Set these in Vercel Dashboard → Settings → Environment Variables:

```
DATABASE_URL=postgresql://...pooled... (Production, Preview, Development)
DIRECT_DATABASE_URL=postgresql://...direct... (Production, Preview, Build)
NEXTAUTH_SECRET=... (Production, Preview, Development)
NEXTAUTH_URL=https://your-domain.vercel.app (Production, Preview)
NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app (Production, Preview)
```

## 5b. Vercel Preview Deployment (Non-Production)

Preview deployments verify migrations, R2, auth, and cron WITHOUT touching
production. Do not promote to production until the readiness report recommends it.

### Preview prerequisites (Vercel Dashboard → Project → Settings)

1. **Separate Neon Preview database**: in the Neon Console create a dedicated
   branch (e.g. `preview`) and use its pooled URL for Preview `DATABASE_URL`
   and its direct URL for Preview `DIRECT_DATABASE_URL`. Never reuse the
   production branch credentials. Verify the target before migrating:
   `SELECT current_database(), inet_server_addr();` must NOT match production.
2. **R2 test bucket**: create `firstfix-photos-test` (or equivalent) with its
   own API token. Set Preview `R2_BUCKET_NAME` to the test bucket. Never reuse
   production R2 credentials in Preview or integration tests.
3. **Auth**: set Preview `NEXTAUTH_SECRET` (fresh `openssl rand -base64 32`;
   Auth.js v5 also honours `AUTH_SECRET`) and `NEXTAUTH_URL` /
   `NEXT_PUBLIC_APP_URL` to the Preview URL
   (e.g. `https://firstfix-git-<branch>-<team>.vercel.app`).
4. **Cron secret**: set Preview `VERCEL_CRON_SECRET` (`openssl rand -hex 32`).
   `CRON_SECRET` is accepted as a fallback alias. Vercel Cron sends
   `Authorization: Bearer <secret>` automatically; the route also accepts
   `x-vercel-cron-secret`. Without a configured secret the route returns 503;
   wrong/missing credentials return 401. Never pass the secret as a query param.
5. **Email**: leave `RESEND_API_KEY` unset in Preview (password-reset delivery
   is skipped with a warning) or use a sandbox sender. Do not send real mail
   from Preview.
6. **Cron schedule**: `vercel.json` schedules `GET /api/internal/cleanup` as
   `0 2 * * *` (daily 02:00 UTC), valid on all Vercel plans including Hobby.
   Sub-24h schedules require Pro — keep the daily default on Hobby.

### Preview migration + verification procedure

```bash
# 1. Confirm the target is the Preview/disposable database (metadata only,
#    never print connection strings):
#    SELECT current_database(), inet_server_addr();
# 2. Apply pending migrations with the documented workflow (never db push):
npm run db:migrate:deploy
# 3. Confirm:
npm run db:migrate:status   # expect "Database schema is up to date!"
npx prisma validate
# 4. Live R2 check against the TEST bucket only:
R2_ACCOUNT_ID=... R2_TEST_ACCESS_KEY_ID=... R2_TEST_SECRET_ACCESS_KEY=... \
R2_TEST_BUCKET_NAME=firstfix-photos-test npx tsx scripts/r2-live-verify.ts
# 5. Health + smoke tests:
curl https://<preview-url>/api/health   # expect {"status":"healthy",...}
#    /login, /ops, /install, photo upload → confirm → view, cron route 401/200
```

### Rollback and troubleshooting (Preview)

- **Bad deploy**: Vercel Dashboard → Deployments → previous Preview deployment → Promote/Redeploy.
- **Bad migration**: create a new Neon branch from the pre-migration point in
  time, point Preview `DATABASE_URL` at it, redeploy. Never edit applied
  migrations; add a follow-up migration instead.
- **Cron 401/503**: 503 = secret not configured in Preview env; 401 = wrong or
  missing `Authorization: Bearer` / `x-vercel-cron-secret` header.
- **R2 503 from photo routes**: R2 env vars missing in Preview — set the TEST
  bucket vars, redeploy, retry.

## 6. Connection Pooling (Neon PgBouncer)

Neon provides built-in connection pooling via PgBouncer:

- **Pooled URL** (for `DATABASE_URL`): `postgresql://.../neondb?sslmode=require&channel_binding=require&pgbouncer=true`
  - Use for **application runtime** (Next.js serverless functions)
  - Handles connection reuse across function invocations
- **Direct URL** (for `DIRECT_DATABASE_URL`): `postgresql://.../neondb?sslmode=require`
  - Use for **migrations** (`prisma migrate deploy`)
  - Bypasses pooler for DDL statements

**Prisma Configuration** (in `prisma/schema.prisma`):

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")       // Pooled for runtime
  directUrl = env("DIRECT_DATABASE_URL") // Direct for migrations
}
```

Prisma uses `DIRECT_DATABASE_URL` for migrations and requires it to be defined during `prisma generate` / `prisma validate`.

## 7. Verify Deployment Health

After deployment, check:

```bash
# Health endpoint
curl https://your-domain.vercel.app/api/health

# Expected response (production build reports package version locally;
# Preview/Vercel deployments fall back to the short commit SHA):
{
  "status": "healthy",
  "timestamp": "2026-...",
  "database": { "connected": true, "latencyMs": 12 },
  "rateLimitBackend": "active",
  "version": "0.1.0",
  "commitSha": "1fecdbc"
}
```

Smoke-test critical paths:
- `/` → Landing page loads
- `/login` → Auth works
- `/ops` → Dashboard loads with data
- `/install` → Installer view works

## 8. Backups & Disaster Recovery

### Neon Free Tier
- **Point-in-Time Recovery (PITR)**: 7-day history
- **Branch-based recovery**: Create restore branch from any timestamp
- **Manual backup**: Not available on Free tier

### Neon Pro/Scale Tiers (Recommended for Production)
- **PITR**: Up to 30-90 days
- **Branch restore**: Instant clone from any point
- **Manual backup**: `pg_dump` via Neon CLI

### Recovery Procedure

```bash
# 1. Identify restore point (timestamp before issue)
# 2. In Neon Console → Branches → "Create branch from point in time"
# 3. Update Vercel DATABASE_URL to new branch's pooled URL
# 4. Redeploy (or wait for auto-deploy)
# 5. Verify data integrity
```

### RPO/RTO Targets
- **RPO (Recovery Point Objective)**: ≤ 5 minutes (Neon PITR granularity)
- **RTO (Recovery Time Objective)**: ≤ 15 minutes (branch creation + deploy)

### Testing Recovery
- Quarterly: Create restore branch from 1 hour ago, verify data
- Document results in runbook

### Preview-only restore drill (NOT VERIFIED — do not touch production)

> This drill has NOT been performed and MUST NOT be performed against
> production or any shared database without explicit owner authorization. It
> targets a disposable Neon Preview branch only.

Prerequisites: a dedicated Preview branch with its own pooled/direct URLs
(see §5b), disposable demo data only, no real user content.

1. **Record the starting point** (metadata only, never print URLs):
   `SELECT current_database(), inet_server_addr();` — confirm it is the
   Preview branch. Record the branch id, timestamp and job/photo counts:
   `SELECT count(*) FROM "Job"; SELECT count(*) FROM "PhotoAsset";`
2. **Create a restore point**: in the Neon Console → Branches → the Preview
   branch → "Create branch from point in time" (e.g. 5 minutes ago). Record
   the new branch id.
3. **Simulate loss on the Preview branch only**: delete one disposable demo
   job through the app UI (never raw SQL against shared data).
4. **Restore**: point Preview `DATABASE_URL`/`DIRECT_DATABASE_URL` at the
   restore branch, redeploy the Preview deployment, re-run the counts from
   step 1.
5. **Expected results**: counts match the pre-deletion snapshot; `/api/health`
   reports healthy; login and the installer/ops reads work; the deleted demo
   job is back.
6. **Recovery checks**: `npm run db:migrate:status` → "Database schema is up
   to date!"; no `FAILED` photo assets attributable to the drill; audit rows
   for the drill window reviewed.
7. **Tear down**: delete the throwaway branches when done; restore Preview
   env vars to the canonical Preview branch.

Photo-storage recovery while R2 is disabled: there are no real photo objects,
so nothing can be lost — but equally, no photo recovery has ever been
exercised. Before real photos are stored, the following planning is still
required (NOT VERIFIED): enable R2 object versioning or a replicated backup
bucket for the production bucket; define who may restore objects and how the
database rows are re-reconciled afterwards (the orphan reconciler only
handles temp objects, not final-object restore); run the drill above against
the TEST bucket first. Until then, treat photo durability as single-copy.

## 9. Database Troubleshooting

### Common Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| `P1001: Can't reach database` | Wrong URL / IP block | Check Neon allowed IPs (0.0.0.0/0 for Vercel) |
| `Prepared statement already exists` | PgBouncer transaction pooling | Use pooled URL for app, direct for migrations |
| `Migration failed: relation exists` | Drift / manual changes | `prisma migrate resolve --applied <migration>` or reset dev DB |
| Slow queries | Missing indexes | Check `prisma/migrations/*.sql` indexes, add `@@index` |

### Connection Pool Exhaustion
- Neon Free: 100 connections
- Use pooled URL (`pgbouncer=true`)
- Prisma connection limit: `prisma.$connect()` per request (serverless-friendly)

## 10. Monitoring & Alerting

### Recommended Checks
- `/api/health` endpoint (uptime monitor)
- Neon Dashboard → Monitoring (CPU, connections, storage)
- Vercel Function logs (database errors)
- P95 latency on health endpoint < 100ms

### Alerts to Configure
- Health endpoint returns 503
- Neon connection count > 80% of limit
- Database storage > 80% of plan limit
- Migration failures in Vercel deploy logs

## 11. Cost Optimization (Neon Free Tier Limits)

| Resource | Free Tier | Notes |
|----------|-----------|-------|
| Storage | 0.5 GiB | Sufficient for ~10k jobs |
| Compute | 190 hrs/mo | Auto-suspend after 5 min idle |
| PITR | 7 days | Upgrade for longer history |
| Connections | 100 | Pooled handles burst traffic |

## 12. Security Checklist

- [ ] `DATABASE_URL` uses SSL (`sslmode=require`)
- [ ] `NEXTAUTH_SECRET` is 32+ random bytes
- [ ] `NEXTAUTH_URL` matches production domain exactly
- [ ] Neon IP allowlist includes `0.0.0.0/0` (for Vercel) or use Neon's Vercel integration
- [ ] No `.env` files in repository
- [ ] Database user has minimal required permissions (Neon manages this)

---

## Quick Reference Commands

```bash
# Development
npm run db:migrate:dev --name feature_name   # Create + apply migration
npm run db:migrate:status                    # Check migration status
npm run db:studio                            # Open Prisma Studio
npm run db:reset                             # Full reset + seed (guarded: local/disposable only)

# Preview / Production (controlled — verify target first, see §4)
npm run db:migrate:deploy                    # Apply pending migrations

# Vercel Deploy (migrations are NOT part of the build)
# Build command: prisma generate && next build
```

## 12. Security Hardening (Phase 5)

### Content Security Policy
- Configured in `next.config.ts` with a narrow allowlist:
- `default-src 'self'`
- `script-src 'self' 'unsafe-inline' https://js.stripe.com`
- `style-src 'self' 'unsafe-inline'`
- `img-src 'self' data: https://<R2_ACCOUNT>.r2.cloudflarestorage.com`
- `frame-ancestors 'none'` (via `X-Frame-Options: DENY`)
- `form-action 'self'`
- `base-uri 'self'`

### Strict Transport Security
- `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` header

### Other Security Headers
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()` (`camera=(self)` is deliberate: first-party installer photo capture uses `getUserMedia`)

### CSRF Protection
- Session cookie `SameSite: strict` (changed from `lax`)
- Double-submit cookie pattern (`src/lib/csrf.ts`): CSRF token set on GET, validated on POST via constant-time comparison
- Rate-limit helper `withRateLimit` (`src/lib/rate-limit.ts`) wraps API routes for throttling — separate from CSRF
- CSRF-enforced: photo upload-authorize / confirm / delete routes and job-mutation server actions; register, password-reset and NextAuth routes intentionally out of scope (Auth.js built-in CSRF)
- CSRF token available via `X-CSRF-Token` header or form field

### Rate Limiting
- Configurable via `RATE_LIMIT_MAX_REQUESTS` environment variable (default: 60 per minute)
- Endpoint-specific limits:
  - Login/password-reset: 10 requests per 1-minute window per IP
  - Register: 60 requests per 1-minute window per IP
  - Photo upload-authorize: 20 requests per 1-minute window per IP
  - Photo confirmation: 20 requests per 1-minute window per IP
- Uses IP-aware filtering (trusts `X-Forwarded-For` behind Vercel proxy)
- Rate limit info returned in response headers: `x-rate-limit-limit`, `x-rate-limit-remaining`, `x-rate-limit-reset`
- Shared PostgreSQL counters (`RateLimitCounter`) work across instances within one environment (per-environment DB state, no cross-region Redis); health reports `rateLimitBackend: active` vs `unverified`.

### R2 Upload Limits
- Maximum upload size: 5MB (configured via `MAX_UPLOAD_SIZE_BYTES`)
- Enforced both before upload (client-side declaration in `validateFileUpload`)
- And during confirmation (server-side verification via `validateObjectSize` using `HeadObjectCommand`)
- Invalid/oversized uploads are rejected at confirmation gate
- Configuration: `PENDING_CLEANUP_MAX_AGE_MS` (default: 1 hour for abandoned upload cleanup)

### Abandoned Upload Cleanup
- Scheduled task: `cleanupAbandonedUploads(maxAgeMs?: number)`
- Removes PENDING PhotoAsset records and corresponding `/temp/` R2 objects
- Idempotent and safe to retry (deleting already-deleted objects is a no-op)
- Does NOT delete confirmed final objects or active uploads
- Does NOT delete objects without a known `/temp/` key (DB cleanup only)
- Run via Vercel Cron Jobs, background worker, or cron daemon
- Configuration: `PENDING_CLEANUP_MAX_AGE_MS` environment variable

### Photo Replay Protection
- **Quarantine-to-final promotion pattern**: Upload authorizes presigned PUT to temp key
  - Format: `orgId/jobId/checkId/temp/{uuid}.{ext}` (5 min expiry)
- Confirmation copies from temp to final key via R2 `CopyObject`
  - Final key format: `orgId/jobId/checkId/{photoId}.{ext}` (immutable)
- Presigned upload URL cannot overwrite final object (only works for temp key)
- Magic bytes validation during confirmation (JPEG/PNG/WebP/HEIC)
- Failed promotion, failed deletion, and DB failures handled safely
- Final stored photo reference is the one used by the verification gate

### Database Migration Audit
- Migration history is consistent: `prisma migrate status` is the source of truth (it lists applied vs pending entries; do not rely on a hardcoded count here)
- `prisma migrate status` shows "Database schema is up to date!"
- Migration SQL matches Prisma schema definitions
- No schema changes made outside the migration workflow
- Future deployments will apply only pending migrations (idempotent via `prisma migrate deploy`)

### Observability
- Structured logging via `monitoring.ts` reportError()
- Health check at `/api/health` distinguishes app availability from DB dependency
- Authentication/authorization failures logged without leaking secrets
- Upload confirmation failures and cleanup errors tracked
