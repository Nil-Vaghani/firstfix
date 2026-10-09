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
| `NEXT_PUBLIC_ERROR_TRACKING_URL` | All | Sentry/other error tracking endpoint (optional) |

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

### Production (Vercel)

**Automatic on Deploy** (recommended):

1. Add `prisma migrate deploy` to Vercel Build Command:
   ```
   prisma migrate deploy && prisma generate && next build
   ```

2. Or use a separate deploy script:
   ```bash
   # In package.json:
   "db:migrate:deploy": "prisma migrate deploy"
   ```

3. Vercel runs this on every production deploy — safe, idempotent, applies only pending migrations.

### Manual Production Migration (if needed)

```bash
# From local machine with DIRECT_DATABASE_URL set
export DIRECT_DATABASE_URL="<neon-direct-connection-string>"
npm run db:migrate:deploy
```

## 5. Build & Deploy Configuration

### Vercel Project Settings

- **Framework Preset**: Next.js
- **Build Command**: `prisma migrate deploy && prisma generate && next build`
- **Install Command**: `npm install` (runs `postinstall: prisma generate` automatically)
- **Output Directory**: `.next` (default)

### Required Vercel Environment Variables

Set these in Vercel Dashboard → Settings → Environment Variables:

```
DATABASE_URL=postgresql://...pooled... (Production, Preview, Development)
DIRECT_DATABASE_URL=postgresql://...direct... (Production only)
NEXTAUTH_SECRET=... (Production, Preview, Development)
NEXTAUTH_URL=https://your-domain.vercel.app (Production, Preview)
NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app (Production, Preview)
```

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
  provider = "postgresql"
  url      = env("DATABASE_URL")  // Pooled for runtime
}
```

Prisma automatically uses `DIRECT_DATABASE_URL` for migrations if present.

## 7. Verify Deployment Health

After deployment, check:

```bash
# Health endpoint
curl https://your-domain.vercel.app/api/health

# Expected response:
{
  "status": "healthy",
  "timestamp": "2026-...",
  "database": { "connected": true, "latencyMs": 12 },
  "version": "0.1.0"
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
npm run db:reset                             # Full reset + seed

# Production (local with DIRECT_DATABASE_URL)
npm run db:migrate:deploy                    # Apply pending migrations

# Vercel Deploy (automatic)
# Build command: prisma migrate deploy && prisma generate && next build
```