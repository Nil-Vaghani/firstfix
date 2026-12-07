# FirstFix — Contractor Quality Management for Clean-Energy Heat-Pump Rollouts

> **Zero avoidable return visits:** FirstFix enforces a strict, server-side transactional verification gate that blocks installers from submitting jobs until every required photo, meter reading, and sign-off is verified on-site — eliminating repeat callback visits and turning subcontractor quality into transparent, actionable metrics.

[![CI Checks](https://github.com/Nil-Vaghani/firstfix/actions/workflows/ci.yml/badge.svg)](https://github.com/Nil-Vaghani/firstfix/actions/workflows/ci.yml)
**Live Demo:** [https://firstfix-beta.vercel.app](https://firstfix-beta.vercel.app) *(or use 1-click demo logins locally)*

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
   # Enable demo mode and UI shortcuts
   DEMO_MODE="true"
   NEXT_PUBLIC_DEMO_MODE="true"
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

## Quick Start (Local Development)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Nil-Vaghani/firstfix.git
cd firstfix
npm install
```

### 2. Environment Configuration
Create a `.env` file from the template:
```bash
cp .env.example .env
```
Ensure `DATABASE_URL` and `NEXTAUTH_SECRET` are defined. R2 variables are optional for local development (storage degrades gracefully to placeholder mode when unconfigured).

### 3. Initialize Database & Seed
```bash
# Generate Prisma Client and apply migrations
npm run db:migrate:dev

# Seed realistic demo data (subcontractors, buildings, active jobs)
npm run db:seed
```

### 4. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the landing page, or click one of the instant 1-click demo logins at [http://localhost:3000/login](http://localhost:3000/login).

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

## License

MIT License — see [LICENSE](LICENSE) for details. Designed and engineered for clean-energy contractor quality operations.
