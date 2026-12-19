# FirstFix — Contractor Quality Management for Clean-Energy Heat-Pump Rollouts

> **Zero avoidable return visits:** FirstFix enforces a strict, server-side transactional verification gate that blocks installers from submitting jobs until every required photo, meter reading, and sign-off is verified on-site — eliminating repeat callback visits and turning subcontractor quality into transparent, actionable metrics.

[![CI Checks](https://github.com/Nil-Vaghani/firstfix/actions/workflows/ci.yml/badge.svg)](https://github.com/Nil-Vaghani/firstfix/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Nil-Vaghani/firstfix/badge)](https://scorecard.dev/viewer/?uri=github.com/Nil-Vaghani/firstfix)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/0/badge)](https://www.bestpractices.dev/) *(activate Best Practices ID once repo is public)*
**Live Demo:** [https://firstfix-beta.vercel.app](https://firstfix-beta.vercel.app) *(or use 1-click demo logins locally)*

---

## Quick Start (Local Development)

```bash
git clone https://github.com/Nil-Vaghani/firstfix.git
cd firstfix
cp .env.example .env
# Set DATABASE_URL and NEXTAUTH_SECRET in .env (or start Postgres + S3 + Mailpit via Docker):
docker compose up -d postgres s3 mailpit
npm install
npm run db:migrate:dev
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the landing page, or sign in at [http://localhost:3000/login](http://localhost:3000/login). Mailpit UI (if using Docker Compose) is available at [http://localhost:8025](http://localhost:8025).

---

## The Problem & The Solution

Heat-pump and clean-energy installations suffer from high return-visit rates (costing ~$280 per repeat truck roll) due to missing photos, improper flow temperatures, uninsulated pipework, or unrecorded hydraulic balancing. 

**FirstFix closes this loophole:**
1. **Field Installer Mobile App (`/install`)**: Mobile-first workflow. Sensor readings (pressure, flow temperature) are range-checked live against technical thresholds. Mandatory high-resolution photo uploads are validated via Cloudflare R2. The submission gate remains strictly locked until 100% of required checks pass.
2. **Operations Dashboard (`/ops`)**: Portfolio visibility up to date on every load for operations and HQ. Surfaces first-time-fix (FTF) rates, avoidable return-visit counts, total callback costs ($), and automated partner contractor scorecards identifying the primary rework drivers.
3. **Formal Commissioning Protocol**: Generate and print standardized verification / handover certificates with one click.

---

## 1-Click Demo Accounts & Separate Demo Deployment

> **Safety notice:** Demo credentials are for **local development only** — production databases are strictly **NOT seeded with demo data**. Demo credentials and quick-login shortcuts are strictly **disabled by default in production builds**. Production client bundles contain **zero demo passwords and zero demo emails**. Server-side demo seeding endpoints refuse to run when demo mode is disabled.

### Deploying a Separate Demo Instance
To host a publicly evaluable or internal demo instance without exposing production data:
1. **Dedicated Database**: Configure an isolated database (`DATABASE_URL`). Never point a demo deployment at a production database.
2. **Environment Variables**:
   ```bash
   # Enable demo mode and UI shortcuts (legacy DEMO_MODE / NEXT_PUBLIC_DEMO_MODE also work as fallback)
   ENABLE_DEMO_MODE="true"
   DEMO_PASSWORD="DemoPass123!"
   DEMO_OPS_EMAIL="ops@demo.firstfix.app"
   DEMO_INSTALLER_EMAIL="installer@demo.firstfix.app"
   DEMO_ADMIN_EMAIL="admin@demo.firstfix.app"
   DEMO_DOMAIN="demo.firstfix.app"
   ALLOW_DEMO_SEED="true"
   ```
3. **Database Reset & Seeding**:
   ```bash
   ALLOW_DEMO_SEED=true npm run db:reset
   ```

> **Warning:** Demo credentials are for **local demo only — never use in production**.

For immediate evaluation in development or on a configured demo deployment:

| Role | Email | Password | Surface | Focus |
|---|---|---|---|---|
| **Operations Manager** | `ops@demo.firstfix.app` | `DemoPass123!` | `/ops` | First-time-fix rate, callback costs, contractor scorecards & review |
| **Field Installer** | `installer@demo.firstfix.app` | `DemoPass123!` | `/install` | Mobile verification checklist, meter readings & photos up to date on every load |
| **Organization Admin** | `admin@demo.firstfix.app` | `DemoPass123!` | `/ops` | Full tenant management, contractor dispatch & organization settings |

---

## Commissioning / Protocol Print Gating Policy

FirstFix enforces a single, non-negotiable rule across all surfaces:
- **Print Permitted**: A job protocol can be printed or exported **strictly when the job status is `VERIFIED` or `CLOSED`** and all required checks have passed (`gateState(checks).canSubmit === true`).
- **Print Gated**: For all other statuses (`ASSIGNED`, `IN_PROGRESS`, `SUBMITTED`, `REWORK`), the print button is disabled with the explicit message `"Available once job is verified"`, and the legal "Statement of verification" text is withheld (`null`).
- **Clean A4 Output**: Dedicated print stylesheets hide interactive UI buttons, internal quality review panels, and visit histories, ensuring clean black-and-white A4 printing with intact metadata, readings, and signature blocks.

---

## Core Architecture & Engineering Highlights

- **Server-Enforced Transactional Verification Gate**: The verification gate logic is evaluated both client-side for instant reactive feedback and server-side in `prisma.$transaction` calls (`submitJob`, `verifyJob`, `requestRework`), ensuring that client-side bypasses or network races can never mark incomplete jobs as submitted.
- **Enterprise Multi-Tenancy & Tenant Isolation**: Every query and database mutation is scoped strictly to the authenticated user's `organizationId` from the verified session, protecting against IDOR attacks and cross-tenant leakage.
- **Quarantine-to-Final Cloudflare R2 Upload Pipeline**: Direct-to-storage presigned `PUT` upload URLs (5-minute TTL) with magic-byte inspection (JPEG, PNG, WebP, HEIC) preventing MIME-spoofing attacks. Assets are quarantined under `/temp/` and promoted atomically to permanent storage paths under unique server-generated keys upon confirmation. An automated background worker reconciles and purges abandoned or expired uploads. Includes graceful local fallback (`storageAvailable = false`) when R2 credentials are omitted.
- **Defense-in-Depth Security**:
  - Double-submit CSRF protection on all server actions and mutations (`firstfix_csrf` cookie).
  - Multi-tier login throttling combining IP rate-limiting and account-level failure tracking (5 failed attempts → 15-minute lockout). Note: Account lockout is enforced per target account; this defends against distributed credential-stuffing attacks at the accepted trade-off of a potential denial-of-service vector against known user emails (partially mitigated by IP throttling).
  - Bcrypt password hashing (cost factor 12) with timing-attack mitigation (dummy hash verification on missing users).
  - Hardened Content Security Policy (CSP) with Strict Transport Security (HSTS) and restrictive Permissions-Policy.
- **Distributed PostgreSQL Rate Limiting**: Shared BigInt window rate limiter supporting multi-instance deployments with fail-open operational telemetry.
- **Real-Postgres CI Pipeline**: Full end-to-end GitHub Actions CI testing against a live PostgreSQL service container, validating migrations, schema parity, and test suites.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router) · React 19 · TypeScript (Strict Mode)
- **Styling & Design System**: Tailwind CSS v4 · Lucide Icons · Deep Navy (`#0f172a`) brand with strict semantic status tokens (green = PASS, amber = REVIEW, rose = REWORK/blocked, neutral = CLOSED), Clash Display + Satoshi typography (`tabular-nums`, `text-rendering: geometricPrecision`), hairline borders, and CSS-only gate focal motion
- **Database & ORM**: PostgreSQL (Neon serverless / local Postgres) with Prisma 6
- **Storage**: Cloudflare R2 (S3-compatible presigned object storage)
- **Authentication**: Auth.js (NextAuth v5) with JWT strategy and secure cookie sessions
- **Testing**: Jest · ts-jest (40+ unit and integration test suites)
- **Deployment**: Vercel

---

## Self-Hosting (Docker + PostgreSQL + S3/MinIO)

FirstFix runs on any container host using [Dockerfile](Dockerfile) and [docker-compose.yml](docker-compose.yml) with PostgreSQL 16, MinIO (or AWS S3 / Cloudflare R2), and a cron sidecar calling `/api/internal/cleanup`.

1. **Create `.env` from `.env.example`** and set at minimum:
   - `POSTGRES_PASSWORD`, `NEXTAUTH_SECRET` (`openssl rand -base64 32`), `S3_SECRET_ACCESS_KEY`, `CRON_SECRET` (`openssl rand -hex 32`)
   - `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` (your public URL)
2. **Start services**:
   ```bash
   docker compose up -d --build
   ```
3. **Apply database migrations**:
   ```bash
   docker compose run --rm --no-deps app npx prisma migrate deploy
   ```
   *(If using the minimal runner image without devDependencies, run `npx prisma@6.19.3 migrate deploy` from your host/CI against `DIRECT_DATABASE_URL`.)*
4. **Verify health**:
   - Liveness: `GET /api/healthz` → `200 {"status":"ok"}`
   - Readiness (DB check): `GET /api/readyz` → `200 {"status":"ready"}`
   - Detailed diagnostics: `GET /api/health` with `Authorization: Bearer $CRON_SECRET`
5. **Bootstrap first organization**: Visit `/register` (allowed automatically while 0 organizations exist, even when `ALLOW_PUBLIC_REGISTRATION=false`).

### Reference Deployment (Vercel + Neon)
See [DEPLOY.md](DEPLOY.md) for the Vercel + Neon PostgreSQL setup (`vercel.json` schedules `/api/internal/cleanup` daily at `02:00 UTC`).

---

## Environment Variable Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string (pooled in serverless) |
| `DIRECT_DATABASE_URL` | Prod | — | Direct PostgreSQL connection string for `prisma migrate` |
| `NEXTAUTH_SECRET` | Yes | — | Random 32+ char secret (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` | Prod | `http://localhost:3000` | Canonical app URL |
| `NEXT_PUBLIC_APP_URL` | Prod | `http://localhost:3000` | Public app URL for metadata & email links |
| `S3_ENDPOINT` | Photo upload | — | S3-compatible endpoint (e.g. `http://minio:9000`) |
| `S3_REGION` | Photo upload | `auto` | S3 region (e.g. `us-east-1`, `eu-central-1`) |
| `S3_ACCESS_KEY_ID` | Photo upload | — | S3 access key (fallback: `R2_ACCESS_KEY_ID`) |
| `S3_SECRET_ACCESS_KEY` | Photo upload | — | S3 secret key (fallback: `R2_SECRET_ACCESS_KEY`) |
| `S3_BUCKET_NAME` | Photo upload | — | S3 bucket name (fallback: `R2_BUCKET_NAME`) |
| `S3_FORCE_PATH_STYLE` | MinIO | `false` | Set `"true"` for MinIO / path-style S3 |
| `S3_PUBLIC_HOST` | Optional | — | Additional CSP origin for CDN/public photo host |
| `R2_ACCOUNT_ID` | Optional | — | Legacy Cloudflare R2 account ID fallback |
| `RESEND_API_KEY` | Optional | — | Resend API key for password reset & verification emails |
| `FROM_EMAIL` | Optional | `FirstFix <noreply@firstfix.app>` | Sender address for transactional emails |
| `REQUIRE_EMAIL_VERIFICATION` | Optional | `true` if Resend set, else `false` | Require email verification on `/register` |
| `ALLOW_PUBLIC_REGISTRATION` | Optional | `false` in prod (0-org bootstrap allowed) | Allow open `/register` sign-ups |
| `CRON_SECRET` / `VERCEL_CRON_SECRET` | Prod | — | Bearer secret for `/api/internal/cleanup` & `/api/health` details |
| `ENABLE_DEMO_MODE` | Dev only | `false` | Enable 1-click demo accounts (blocked in prod unless `ALLOW_DEMO_IN_PRODUCTION=true`) |
| `PHOTO_RETENTION_DAYS` | Optional | unset (keep forever) | Days before confirmed `PhotoAsset` & S3 objects are pruned |
| `AUDIT_LOG_RETENTION_DAYS` | Optional | unset (keep forever) | Days before `AuditLog` rows are pruned |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional | — | Public contact & pilot email |
| `NEXT_PUBLIC_SHOW_PILOT_CTA` | Optional | `true` | Set `"false"` to hide landing page Request a Pilot section |
| `NEXT_PUBLIC_LEGAL_ENTITY_NAME` | Optional | — | Operator company name on `/terms` and `/privacy` |
| `NEXT_PUBLIC_LEGAL_ADDRESS` | Optional | — | Operator address on `/terms` |
| `NEXT_PUBLIC_LEGAL_EMAIL` / `NEXT_PUBLIC_PRIVACY_EMAIL` | Optional | `NEXT_PUBLIC_CONTACT_EMAIL` | Legal & GDPR contact emails |
| `NEXT_PUBLIC_LOCALE` | Optional | `en` | Default UI shell/error locale (`en` or `de`) |
| `ERROR_TRACKING_URL` / `NEXT_PUBLIC_ERROR_TRACKING_URL` | Optional | — | JSON webhook endpoint for error reporting |

---

## Upgrade, Migration & Backup/Restore Guide

### Upgrading Safely
1. **Back up the database** before every upgrade:
   ```bash
   pg_dump "$DIRECT_DATABASE_URL" -Fc -f "backup-$(date +%F).dump"
   ```
2. **Pull new release & apply additive migrations** *before* routing traffic to new containers:
   ```bash
   git pull origin main
   npx prisma migrate deploy
   docker compose up -d --build
   ```
3. **Rollback**: Stop the new container and redeploy the previous image tag. Because FirstFix uses additive migrations, the previous app version remains compatible unless a major release notes otherwise. To restore a database snapshot:
   ```bash
   pg_restore --clean --if-exists -d "$DIRECT_DATABASE_URL" backup-YYYY-MM-DD.dump
   ```
4. **Object Storage Backups**: Enable bucket versioning or periodic `mc mirror` / `rclone sync` to a secondary S3 bucket.

---

## Fresh-Clone Setup & Verification Plan

Run these steps on a clean machine (automated in CI job `docker-smoke`):
1. `git clone https://github.com/Nil-Vaghani/firstfix.git && cd firstfix`
2. `cp .env.example .env` and set `POSTGRES_PASSWORD`, `NEXTAUTH_SECRET`, `S3_SECRET_ACCESS_KEY`, `CRON_SECRET`.
3. `docker compose up -d --build`
4. `npx prisma@6.19.3 migrate deploy` against the compose Postgres database.
5. Verify `curl -fsS http://localhost:3000/api/readyz` returns `200 {"status":"ready"}`.
6. Open `http://localhost:3000/register`, create the first organization, and sign in at `http://localhost:3000/login`.

---

## Testing & Quality Assurance

```bash
# Typecheck
npx tsc --noEmit

# Linting
npm run lint

# Unit test suites (in-memory mock suites)
npm test

# Real PostgreSQL integration test suite (21 DB-gated suites including tenant isolation & verification gate)
# Start a local postgres cluster or provide a disposable database:
createdb -h localhost -p 5432 -U postgres firstfix_test
DATABASE_URL="postgresql://postgres@localhost:5432/firstfix_test" npx prisma db push
DATABASE_URL="postgresql://postgres@localhost:5432/firstfix_test" npm test

# E2E installer layout & responsive checks (Playwright)
E2E_INSTALLER_EMAIL=installer@demo.firstfix.app E2E_INSTALLER_PASSWORD=DemoPass123! npm run test:e2e:layout

# Full production build
npm run build

# Optional Lighthouse audit (against running server)
npx lighthouse http://localhost:3000 --only-categories=performance,accessibility,best-practices
```

---

## Customizing & White-Labeling

All brand strings, domains, and transactional email colors are centralized in `src/lib/brand.ts` and can be overridden via environment variables without forking (see [docs/how-to/white-labeling.md](docs/how-to/white-labeling.md)):

- `NEXT_PUBLIC_BRAND_NAME` (default: `FirstFix`)
- `NEXT_PUBLIC_BRAND_TAGLINE` (default: `Contractor Quality for Heat-Pump Rollouts`)
- `NEXT_PUBLIC_APP_URL` (derives workspace domain and email links)
- `NEXT_PUBLIC_CONTACT_EMAIL` & `FROM_EMAIL`
- `NEXT_PUBLIC_BRAND_PRIMARY_COLOR` & `NEXT_PUBLIC_BRAND_ACCENT_COLOR`

## Documentation & Architecture

- **API Reference (OpenAPI 3.1 + RFC 9457 Problem Details):** [docs/reference/openapi.yaml](docs/reference/openapi.yaml)
- **Self-Hosting How-To:** [docs/how-to/self-hosting.md](docs/how-to/self-hosting.md)
- **Architecture Decision Records (MADR):** [docs/decisions/README.md](docs/decisions/README.md)
- **Privacy & Data Lifecycle:** [docs/privacy-data-lifecycle.md](docs/privacy-data-lifecycle.md)

---

## License

MIT License — see [LICENSE](LICENSE) for details. Designed and engineered for clean-energy contractor quality operations.
