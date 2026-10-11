# FirstFix — Contractor Quality Management for Heat-Pump Rollouts

A production-ready SaaS tool that attacks the single cost-leak PAUL Tech AG named in its
audited FY2024 report: **subcontractor rework and repeat site visits
(*Nacharbeiten und Mehrfachanfahrten*)** as installation volume scales.

> **The idea in one line:** an installer cannot mark a job "done" until every required
> photo, meter reading and sign-off passes a verification gate on-site — so the second
> (avoidable) visit never gets scheduled. Operations then sees first-time-fix rate,
> the euro cost of repeat visits, and which subcontractors are driving them.

## What's in the App

Two surfaces, one codebase:

1. **Installer app** (`/install`) — mobile-first, German UI. Guided checklist per job type
   (Survey / Installation / Commissioning). Readings are range-validated on the spot
   (e.g. system pressure must be 1.0–2.0 bar); the **"submit" button stays locked** until
   all required checks pass.
2. **Ops dashboard** (`/ops`) — English, for the HQ buyer. First-time-fix rate, repeat-visit
   count, estimated rework cost, per-subcontractor scorecards, and a job drill-down where ops
   can **Verify & close** or **Request rework** (which schedules a return visit and is counted
   against the subcontractor).

The home page (`/`) is the pitch/landing surface.

## Tech Stack

- **Framework**: Next.js 16 (App Router) · React 19 · TypeScript
- **Styling**: Tailwind CSS v4
- **Database**: Neon PostgreSQL (serverless, auto-scaling) with Prisma 6 ORM
- **Authentication**: NextAuth v5 (Credentials provider, secure sessions)
- **Migrations**: Prisma Migrate (production-safe)
- **Testing**: Jest + ts-jest
- **Deployment**: Vercel

The verification gate and metrics live in pure functions in `src/lib/domain.ts` (server-
and client-side, so the installer gets live feedback and the server still enforces the rule).

## Quick Start (Development)

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your DATABASE_URL (Neon dev branch or local PostgreSQL)

# Run migrations and seed demo data
npm run db:migrate:dev      # Creates/applies migrations to dev DB
npm run db:seed             # Loads synthetic German demo data

# Start development server
npm run dev                 # http://localhost:3000
```

### Demo Credentials (local development only — never production)

> **Safety notice:** these accounts exist only in databases created by the
> local demo seed. The seed script (`prisma/seed.ts`) **refuses to run
> against production** (and `db:seed` / `db:reset` / `db:push` are guarded the
> same way) — so these credentials can never be valid in production unless
> someone deliberately bypasses the guard. Never seed production, never reuse
> this password anywhere else, and rotate it immediately if it ever touches a
> shared environment. See [DEPLOY.md](DEPLOY.md) for the seeding policy.

| Role | Email | Password |
|------|-------|----------|
| Org Admin | admin@demo.firstfix.app | DemoPass123! |
| Ops | ops@demo.firstfix.app | DemoPass123! |
| Installer | installer@demo.firstfix.app | DemoPass123! |

### Useful Commands

```bash
npm run db:migrate:dev --name feature_name   # Create + apply new migration
npm run db:migrate:status                    # Check migration status
npm run db:studio                            # Open Prisma Studio
npm run db:reset                             # Full reset + reseed
npm run lint                                 # Lint code
npm run test                                 # Run tests
npm run build                                # Production build
```

## Production Deployment

See [DEPLOY.md](DEPLOY.md) for complete production deployment guide including:

- Neon PostgreSQL setup (dev branch + production)
- Vercel environment configuration
- Connection pooling (Neon PgBouncer)
- Migration workflow (`prisma migrate deploy`)
- Health checks and monitoring
- Backup & disaster recovery
- Cost optimization

### Quick Production Checklist

- [ ] Neon PostgreSQL project created (Production + Dev branch)
- [ ] Vercel project linked to repository
- [ ] Environment variables set in Vercel (DATABASE_URL, DIRECT_DATABASE_URL, NEXTAUTH_SECRET, etc.)
- [ ] Build command: `prisma generate && next build` (never auto-migrate in build — see migration policy below)
- [ ] Health endpoint responding: `/api/health`
- [ ] Production database NOT seeded with demo data (the seed guard refuses production targets; never bypass it)

## Architecture Highlights

### Verification Gate (Core Business Rule)
The installer cannot submit a job until **all required checks pass**:
- Photos attached
- Meter readings within specified range
- Boolean confirmations checked
- Server-side enforcement in `submitJob` action

### Multi-Tenancy
- Organizations are isolated at the database level
- All queries scoped by `organizationId`
- Row-level security via Prisma query scoping

### Role-Based Access Control
| Role | Permissions |
|------|-------------|
| `INSTALLER` | Update assigned job checks, submit own jobs |
| `OPS` | Verify/close jobs, request rework, view all org jobs |
| `ORG_ADMIN` | Manage org users, settings, all OPS permissions |
| `SUPER_ADMIN` | Cross-organization platform administration |

### Security Features
- Secure session cookies (HttpOnly, Secure, SameSite=Lax)
- bcrypt password hashing (cost 12)
- Brute-force protection (5 attempts → 15 min lockout)
- Password strength enforcement
- Audit logging for all mutations
- Password reset with single-use tokens

## Suggested Demo Path (3 minutes)

1. **Ops dashboard** → Start at the **Insight banner** ("X is driving N% of your rework cost") —
   the tool has already done the analysis. Then the KPIs: first-time-fix rate, repeat
   visits, **€ rework cost**, and **projected rework per 1,000 units** (the scaling story).
2. **Rework-cost chart + scorecards** → The red bar / red row (HeizProfi Montage) — a subcontractor
   with low first-time-fix and multiple return visits, surfaced by data, not anecdote.
3. Open a **repeat-visit job** → Show the visit history (Erstanfahrt + Nacharbeit) and the
   rework reason.
4. Switch to the **Installer app** → Open an open job (e.g. a Commissioning), try to submit
   with a missing photo or an out-of-range pressure reading → **submission is blocked**.
5. Complete the checks → submit → back in **Ops**, **Verify & close** the job.
6. Close: *"This gate is why the second visit never gets booked — and the dashboard turns
   subcontractor quality into a number procurement can act on."*

## Notes

- All data is synthetic. Photo capture is simulated (base64 data URLs) for the demo.
- Production uses Neon PostgreSQL; development can use Neon dev branches for parity.
- See [DEPLOY.md](DEPLOY.md) for complete production deployment instructions.

## License

Proprietary — FirstFix Internal Tool