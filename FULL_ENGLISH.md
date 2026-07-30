# FirstFix — Complete Project Documentation (English)

> A full, maintainer-grade walkthrough of the FirstFix codebase: what it is, how it
> works, every file, every feature, the business logic, security, performance, a
> learning path, and a practical engineering roadmap for "what to do next."
>
> Read this once and you should be able to maintain, extend, and deploy the project
> without re-reading the entire codebase.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture](#2-architecture)
3. [Folder & File Structure](#3-folder--file-structure)
4. [Technology Stack](#4-technology-stack)
5. [Code Flow](#5-code-flow)
6. [Feature Breakdown](#6-feature-breakdown)
7. [Database Analysis](#7-database-analysis)
8. [API Analysis (Server Actions)](#8-api-analysis-server-actions)
9. [Business Logic](#9-business-logic)
10. [Dependencies](#10-dependencies)
11. [Security](#11-security)
12. [Environment Configuration](#12-environment-configuration)
13. [Code Quality Review](#13-code-quality-review)
14. [Performance Analysis](#14-performance-analysis)
15. [Learning Guide](#15-learning-guide)
16. [Visual Diagrams](#16-visual-diagrams)
17. [Deep Explanation Mode (file by file)](#17-deep-explanation-mode-file-by-file)
18. [Developer Interview Mode (50 Q&A)](#18-developer-interview-mode-50-qa)
19. [Project Summary (30s / 2m / 5m / interview)](#19-project-summary)
20. [Hidden Knowledge](#20-hidden-knowledge)
21. [WHAT SHOULD I DO NEXT](#21-what-should-i-do-next)

---

## 1. Project Overview

### What is this project?

**FirstFix** is a working demo of a **SaaS tool for contractor quality management in
heat-pump (and general heating) installation rollouts**. It is a [Next.js](https://nextjs.org)
16 web application with two distinct user surfaces sharing one codebase:

1. **Installer app** (`/install`) — a mobile-first, **German-language** field tool. For each
   job, the installer sees a guided checklist (photos, meter readings, sign-offs). The
   "submit/close" button is **locked** until every required check passes. Meter readings are
   range-validated on the spot (e.g. system pressure must be 1.0–2.0 bar).

2. **Ops dashboard** (`/ops`) — an **English-language** management view for the HQ buyer.
   It shows first-time-fix rate, the count of repeat visits, the euro cost of rework,
   per-subcontractor scorecards, and a per-job drill-down where ops can **Verify & close**
   a job or **Request rework** (which schedules a return visit and counts against the
   subcontractor).

The home page (`/`) is the **pitch / landing surface** that frames the problem and links
into the two apps.

### What problem does it solve?

The core problem is **subcontractor rework and repeat site visits** — in German,
*Nacharbeiten und Mehrfachanfahrten*. When a field installer marks a job "done" without
hard proof, defects surface later and a **second (avoidable) visit** has to be scheduled.
Each return trip costs money (the demo models it at **€280 per return visit**). As install
volume scales to thousands or hundreds of thousands of units, this becomes a major,
silent margin leak.

FirstFix attacks this with **one central idea**:

> An installer cannot mark a job "done" until every required photo, meter reading, and
> sign-off passes a **verification gate** on-site — so the second visit never gets
> scheduled in the first place. Operations then sees first-time-fix rate, the euro cost of
> repeat visits, and which subcontractors are driving them.

### Why was it built?

It was built as a **sales / outreach prototype** — a concrete, runnable artifact to win a
15-minute meeting with operations leaders at German heat-pump installation companies. The
supporting docs (`OUTREACH.md`, `YOUR-ACTION-PLAN.md`, `DEPLOY.md`, `pitch/index.html`)
make the business intent explicit: the README points specifically at **PAUL Tech AG**,
which named subcontractor rework and repeat visits as a cost leak in its audited FY2024
report. FirstFix is the "here's how I'd fix exactly your named problem" demo.

So it serves two audiences at once: it is a **product demo** and simultaneously a
**portfolio / pitch piece** for freelance or product-sale conversations.

### Who are the target users?

- **Primary in-product users:**
  - *Field installers / subcontractor crews* — use the German installer app on a phone on-site.
  - *Operations / quality managers at HQ* — use the English ops dashboard to monitor quality,
    cost, and subcontractor performance, and to verify or reject submitted jobs.
- **Primary commercial audience (who the demo is sold to):** Heads/VPs of Operations,
  Field Service, Rollout, or COOs at companies like PAUL Tech AG, thermondo, 1KOMMA5°,
  Enpal, and Viessmann/Vaillant service partners (see `OUTREACH.md`).

---

## 2. Architecture

### Overall architecture

FirstFix is a **single Next.js App Router application** using **React Server Components**
plus a few **Client Components**, with **React Server Actions** as the only write API, and
**Prisma + SQLite** as the data layer. There is no separate backend service, no REST/GraphQL
layer, and (currently) no auth.

The architecture has three clean layers:

```
┌───────────────────────────────────────────────────────────────┐
│  PRESENTATION (React)                                          │
│  - Server Components: pages render on the server, read the DB  │
│    directly via Prisma (page.tsx files)                        │
│  - Client Components: interactive widgets ("use client")       │
│    InstallerJob, OpsJobActions                                 │
├───────────────────────────────────────────────────────────────┤
│  DOMAIN / LOGIC (pure TypeScript)                             │
│  - src/lib/domain.ts: the verification GATE and the METRICS.  │
│    No Prisma, no React — runs identically on server & client. │
├───────────────────────────────────────────────────────────────┤
│  DATA ACCESS                                                  │
│  - Server Actions (src/app/actions.ts): the only writers.     │
│  - Prisma client (src/lib/db.ts) → SQLite (prisma/dev.db)     │
└───────────────────────────────────────────────────────────────┘
```

In the current implementation, the app is organized by route and feature:

- `src/app/` holds route-level pages, layouts, and loading states.
- `src/features/installer/` contains the installer experience and its check input components.
- `src/features/ops/` contains the operations dashboard UI and review actions.
- `src/components/ui/` contains shared UI primitives such as error boundaries and loading skeletons.
- `src/lib/` now also contains environment validation, auth helpers, monitoring hooks, and validation utilities alongside the domain and Prisma logic.

### The single most important architectural decision

The verification gate and all metrics live as **pure functions in
[src/lib/domain.ts](src/lib/domain.ts)** — completely free of Prisma and React. This is
deliberate and is the heart of the design:

- The **client** (`InstallerJob`) calls `gateState()` on every keystroke to give the
  installer **live feedback** and to enable/disable the submit button.
- The **server** (`submitJob` in `actions.ts`) calls the **same** `gateState()` to
  **enforce** the rule authoritatively before writing `SUBMITTED` to the DB.

So the rule is written once, runs in two places, and the client can never bypass it — a
manipulated client request still hits the server-side gate. This is the textbook "shared
domain logic, server is the source of truth" pattern.

### How the parts interact

- **Pages** (`page.tsx`) are async Server Components. They `await prisma.job.findMany(...)`,
  pass plain data into domain functions (`metrics`, `scorecards`, `gateState`), and render.
- **Client components** receive initial data as props, keep local state for snappy UI, and
  call **server actions** to persist changes.
- **Server actions** validate against the domain layer, mutate via Prisma, then call
  `revalidatePath(...)` to invalidate the relevant cached routes so the next render shows
  fresh data.
- **Domain functions** are the glue everybody shares — both UI and actions import from
  `@/lib/domain`.

### Data flow start to finish (a single job's life)

```
ASSIGNED ──(installer edits first check)──▶ IN_PROGRESS
   │                                            │
   │                            (installer fills all required checks)
   │                                            ▼
   │                                        gate passes
   │                                            │
   │                                   submitJob() server action
   │                                            ▼
   │                                       SUBMITTED ──────────────┐
   │                                            │                  │
   │                              ops opens /ops/jobs/[id]         │
   │                          ┌─────────────────┴────────────┐    │
   │                   verifyJob()                     requestRework(reason)
   │                          ▼                                ▼
   │                       CLOSED                           REWORK
   │                  (closedAt set)              (+ new Visit row = Mehrfachanfahrt)
   │                                                           │
   └───────────────────────── REWORK is editable again ◀──────┘
                              (installer fixes, resubmits)
```

Every `requestRework` adds a `Visit` row. **A job with more than one visit is a repeat
visit (Mehrfachanfahrt)** — that single fact drives every metric on the ops dashboard.

---

## 3. Folder & File Structure

```
firstfix/
├── AGENTS.md                  # AI-agent rules: "this Next.js has breaking changes, read the docs"
├── CLAUDE.md                  # One line: @AGENTS.md (imports the rules for Claude)
├── README.md                  # Product story + run instructions + 3-min demo path
├── DEPLOY.md                  # Step-by-step Vercel + Neon Postgres deployment guide
├── OUTREACH.md                # Sales target list + cold-outreach message template
├── YOUR-ACTION-PLAN.md        # Non-technical to-do list for the project owner (deploy/record/pitch)
├── .env                       # DATABASE_URL="file:./dev.db"  (SQLite path)
├── .gitignore                 # Standard Next.js ignores (.next, node_modules, .env*, etc.)
├── package.json               # Scripts + dependencies
├── package-lock.json          # Locked dependency tree
├── next.config.ts             # Next.js config (currently empty/default)
├── next-env.d.ts              # Next.js generated TS types (do not edit)
├── tsconfig.json              # TypeScript config; note path alias "@/*" -> "./src/*"
├── eslint.config.mjs          # ESLint flat config extending next core-web-vitals + typescript
├── postcss.config.mjs         # PostCSS: loads @tailwindcss/postcss (Tailwind v4)
│
├── prisma/
│   ├── schema.prisma          # ★ Data model: Subcontractor, Building, Job, CheckItem, Visit
│   ├── seed.ts                # ★ Generates realistic synthetic German demo data
│   └── dev.db                 # The SQLite database file (created by prisma db push)
│
├── public/                    # Static SVGs shipped by create-next-app (next/vercel/globe/file/window)
│
├── pitch/
│   └── index.html             # Standalone one-page printable pitch (open → Print → Save as PDF)
│
└── src/
    ├── app/
    │   ├── layout.tsx         # Root layout: header nav, footer, global CSS
    │   ├── globals.css        # Tailwind import + base font
    │   ├── page.tsx           # "/" landing/pitch page (reads metrics for live numbers)
    │   ├── actions.ts         # ★★ All server actions (the write API): the 4 mutations
    │   ├── favicon.ico
    │   ├── install/
    │   │   ├── page.tsx       # "/install" job list (German, mobile)
    │   │   └── [id]/page.tsx  # "/install/:id" single-job checklist screen
    │   └── ops/
    │       ├── page.tsx       # "/ops" dashboard (KPIs, chart, scorecards, all-jobs table)
    │       └── jobs/[id]/page.tsx  # "/ops/jobs/:id" job drill-down + review actions
    │
    ├── features/
    │   ├── installer/
    │   │   └── components/
    │   │       ├── InstallerJob.tsx   # Interactive checklist + locked submit button
    │   │       └── CheckInputs/       # Boolean / reading / photo input components
    │   └── ops/
    │       └── components/
    │           ├── OpsJobActions.tsx  # Verify & close / Request rework buttons
    │           ├── StatusBadge.tsx    # Colored status pill
    │           └── ReworkChart.tsx    # Pure-SVG horizontal bar chart
    │
    ├── components/
    │   └── ui/
    │       ├── ErrorBoundary.tsx      # Global error fallback
    │       └── Skeletons.tsx          # Loading skeletons for route-level pages
    │
    └── lib/
        ├── db.ts              # ★ Prisma client singleton (survives dev hot-reload)
        ├── domain.ts         # ★★★ THE core: verification gate + all metrics (pure, shared)
        ├── auth.ts           # Authorization helpers and user-role checks
        ├── env.ts            # Environment validation for startup safety
        ├── errors.ts         # Shared app error types and result wrappers
        ├── monitoring.ts     # Error reporting helper for server actions
        └── validation.ts     # Input validation helpers
```

### Which files are most critical?

In priority order — if you only read five files, read these:

1. **[src/lib/domain.ts](src/lib/domain.ts)** — the gate and every metric. The brain.
2. **[prisma/schema.prisma](prisma/schema.prisma)** — the data model everything maps to.
3. **[src/app/actions.ts](src/app/actions.ts)** — the only way data changes; the state machine.
4. **[src/components/InstallerJob.tsx](src/components/InstallerJob.tsx)** — the live gate UX.
5. **[src/app/ops/page.tsx](src/app/ops/page.tsx)** — how metrics become the dashboard.

`prisma/seed.ts` is critical for *understanding the demo* because the entire story (a strong
subcontractor vs. a problem subcontractor) is hand-authored there.

---

## 4. Technology Stack

| Technology | Version | Role | Why chosen |
|---|---|---|---|
| **Next.js (App Router)** | 16.2.7 | Full-stack React framework — routing, SSR, server actions | One framework for UI + server logic; server actions remove the need for a separate API layer; fast to build a polished demo. **Note: this is a newer Next.js with breaking changes vs. older versions (see AGENTS.md).** |
| **React** | 19.2.4 | UI library; Server + Client Components | Server Components let pages read the DB directly; Client Components handle interactivity. v19 is required by Next 16. |
| **TypeScript** | ^5 | Static typing across the whole codebase | Catches errors at compile time; the shared domain types (`CheckLike`, `JobLike`) make the gate/metrics reusable and safe on both client and server. |
| **Prisma** | ^6.19.3 | ORM + schema + migrations + seed runner | Type-safe DB access generated from one schema; trivial SQLite→Postgres swap; nice `include` for relational reads. |
| **SQLite** | (via Prisma) | Local database (`prisma/dev.db`) | Zero-setup local running — no DB server to install. README/DEPLOY explain swapping to Postgres for hosting. |
| **Tailwind CSS** | ^4 | Utility-first styling | Fast, consistent styling directly in JSX; v4 uses the new `@import "tailwindcss"` + PostCSS plugin model. |
| **@tailwindcss/postcss** | ^4 | PostCSS plugin that compiles Tailwind v4 | Required entry point for Tailwind v4. |
| **tsx** | ^4.22.4 | Runs `prisma/seed.ts` (TypeScript) directly | Lets the seed be authored in TS without a build step. |
| **ESLint** + eslint-config-next | ^9 / 16.2.7 | Linting | Enforces Next.js + TS best practices. |
| **@prisma/client** | ^6.19.3 | The generated, runtime DB client | What the app actually imports to query. |

**What role does each play in one sentence:** Next.js renders pages and runs server actions;
React structures the UI; TypeScript types the domain; Prisma talks to SQLite; Tailwind styles
everything; tsx runs the seed; ESLint keeps it clean.

---

## 5. Code Flow

### What happens when the application starts

1. `npm run dev` runs `next dev`. Next.js boots the App Router.
2. On the first request to any route, the **root layout** [src/app/layout.tsx](src/app/layout.tsx)
   renders: it sets `<html>`, imports `globals.css` (which pulls in Tailwind), and draws the
   shared header (FirstFix logo + nav to `/ops` and `/install`) and footer.
3. The matched **page** (a Server Component) runs on the server. Because every page declares
   `export const dynamic = "force-dynamic"`, Next.js **never caches** the render — each request
   re-reads the database. This guarantees the demo always shows live data.
4. The page calls `prisma...findMany/findUnique`. On the very first DB access, the Prisma
   client singleton in [src/lib/db.ts](src/lib/db.ts) is created (and cached on `globalThis`
   in dev so hot-reload doesn't spawn many clients).
5. The page transforms rows through `domain.ts` functions and returns HTML. Client components
   in the tree (`InstallerJob`, `OpsJobActions`) are hydrated in the browser.

### What happens on key user actions

**A) Installer fills in a check (e.g. enters a pressure reading):**
1. In `InstallerJob` (client), `onReading` fires on every change.
2. It calls `patchLocal(...)` → updates local React state instantly (UI feels live; the
   progress bar and submit button recompute via `gateState(checks)`).
3. It calls `persist(...)` → wraps the `updateCheck` **server action** in a `useTransition`.
4. `updateCheck` (server) loads the check, confirms the job is in an editable status, writes
   the patch, and — if the job was `ASSIGNED` — flips it to `IN_PROGRESS`. Then
   `revalidatePath` refreshes `/install/:id` and `/install`.

**B) Installer submits the job:**
1. Submit button is `disabled` unless `gate.canSubmit` (client gate).
2. On click, `onSubmit` calls the `submitJob` server action.
3. `submitJob` re-loads the job's checks and re-runs `gateState` **on the server**. If the
   gate is not satisfied it returns `{ ok: false, error }` (defense in depth). If satisfied,
   it sets status `SUBMITTED` + `submittedAt`, revalidates `/install/*` and `/ops`, returns
   `{ ok: true }`.
4. Client refreshes the route on success or shows the error message.

**C) Ops verifies a job:**
1. On `/ops/jobs/:id`, `OpsJobActions` shows buttons only when status is `SUBMITTED`.
2. "Verify & close" calls `verifyJob` → sets `CLOSED` + `closedAt`, revalidates ops routes.

**D) Ops requests rework:**
1. "Request rework" reveals a reason textarea.
2. Confirm calls `requestRework(jobId, reason)` → in a single Prisma **transaction**, sets
   status `REWORK` + `reworkReason` **and** creates a new `Visit` row (`"Nacharbeit: …"`).
3. That extra Visit is exactly what makes the job count as a repeat visit in all metrics.

---

## 6. Feature Breakdown

### Feature 1 — Guided per-job checklist (installer)
- **What:** Each job type (SURVEY / INSTALL / COMMISSION) has a fixed list of required checks:
  photos, meter readings (with expected ranges), and boolean sign-offs.
- **How:** Checklist templates are defined in [prisma/seed.ts](prisma/seed.ts) (`TEMPLATES`)
  and materialized into `CheckItem` rows per job. The installer screen
  [src/app/install/[id]/page.tsx](src/app/install/[id]/page.tsx) renders them via the
  `InstallerJob` client component.
- **Files:** `prisma/seed.ts`, `src/app/install/[id]/page.tsx`, `src/components/InstallerJob.tsx`,
  `src/lib/domain.ts`.

### Feature 2 — The verification gate (the core feature)
- **What:** A job can't be submitted until **all required checks pass**. Readings are
  range-validated; photos must be "taken"; booleans must be confirmed.
- **How:** `gateState(checks)` in `domain.ts` computes `canSubmit`. The client uses it to
  lock the button live; the server re-checks it in `submitJob` so it can't be bypassed.
- **Files:** `src/lib/domain.ts` (`checkPasses`, `checkProblem`, `gateState`),
  `src/components/InstallerJob.tsx`, `src/app/actions.ts`.

### Feature 3 — Operational KPIs
- **What:** First-time-fix rate, repeat-visit count, estimated rework cost (€), and projected
  rework cost per 1,000 units.
- **How:** `metrics(jobs)` in `domain.ts`. A "finished" job is `VERIFIED` or `CLOSED`;
  first-time-fix = finished jobs with ≤1 visit; rework cost = (extra visits) × €280.
- **Files:** `src/lib/domain.ts` (`metrics`), `src/app/ops/page.tsx`, also surfaced on `/`.

### Feature 4 — Insight banner ("X is driving N% of your rework cost")
- **What:** A single, pre-computed, actionable callout naming the worst subcontractor.
- **How:** `topReworkDriver(jobs)` ranks subcontractors by rework visits and returns the
  worst plus its cost share.
- **Files:** `src/lib/domain.ts` (`topReworkDriver`), `src/app/ops/page.tsx`.

### Feature 5 — Rework-cost chart (per subcontractor)
- **What:** Horizontal bar chart of estimated rework € per subcontractor, red bars for weak
  performers (first-time-fix < 60%).
- **How:** Pure inline **SVG** — no chart library, server-rendered.
- **Files:** `src/components/ReworkChart.tsx`, fed by `scorecards()` in `src/app/ops/page.tsx`.

### Feature 6 — Subcontractor scorecards table
- **What:** Per-subcontractor rows: region, job count, first-time-fix %, repeat visits;
  weak rows highlighted rose.
- **How:** `scorecards(jobs)` groups jobs by `subcontractorId` and runs `metrics` per group.
- **Files:** `src/lib/domain.ts` (`scorecards`), `src/app/ops/page.tsx`.

### Feature 7 — Job drill-down + review actions (ops)
- **What:** Full checklist with pass/fail reasons, visit history (Erstanfahrt + Nacharbeiten),
  and Verify/Rework actions.
- **How:** [src/app/ops/jobs/[id]/page.tsx](src/app/ops/jobs/[id]/page.tsx) renders;
  `OpsJobActions` performs the mutations.
- **Files:** `src/app/ops/jobs/[id]/page.tsx`, `src/components/OpsJobActions.tsx`, `src/app/actions.ts`.

### Feature 8 — Rework loop (the cost generator)
- **What:** Rejecting a submitted job creates a new visit and reopens the job for the installer.
- **How:** `requestRework` transaction in `actions.ts`; `REWORK` is in `EDITABLE_STATUSES`.
- **Files:** `src/app/actions.ts`, `src/lib/domain.ts`.

### Feature 9 — Bilingual UX by audience
- **What:** Installer screens are German (the crews); ops screens are English (the buyer).
- **How:** Each `CheckItem` stores both `label` (EN) and `labelDe` (DE); installer UI uses
  `labelDe`, ops UI uses `label`. UI strings are hardcoded per surface.
- **Files:** `prisma/schema.prisma`, `prisma/seed.ts`, `InstallerJob.tsx` vs ops pages.

### Feature 10 — Landing / pitch page
- **What:** Public-facing problem framing with live KPI numbers pulled from the same metrics.
- **Files:** `src/app/page.tsx`.

---

## 7. Database Analysis

The schema lives in [prisma/schema.prisma](prisma/schema.prisma). Provider is **SQLite**
(`url = env("DATABASE_URL")`). All types are Postgres-compatible so the provider can be
swapped with a one-line change (see `DEPLOY.md`).

### Models / tables

**Subcontractor** — an installation partner firm.
| Field | Type | Notes |
|---|---|---|
| id | String @id cuid | PK |
| name | String | e.g. "HeizProfi Montage UG" |
| region | String | e.g. "Berlin-Brandenburg" |
| contactName | String | |
| jobs | Job[] | one-to-many |

**Building** — the physical site where work is done.
| Field | Type | Notes |
|---|---|---|
| id | String @id cuid | PK |
| street, city, postalCode | String | address |
| units | Int | apartments in the building (the "units" in "per 1,000 units") |
| heatingType | String | e.g. "Gasheizung (Bestand)" |
| jobs | Job[] | one-to-many |

**Job** — one field visit's worth of work at a building, by a subcontractor. The central entity.
| Field | Type | Notes |
|---|---|---|
| id | String @id cuid | PK |
| jobNumber | String @unique | e.g. "PNZ-MA-1001" |
| type | String | SURVEY \| INSTALL \| COMMISSION |
| status | String @default("ASSIGNED") | the state machine |
| scheduledDate | DateTime | |
| installerName | String | the individual crew person |
| buildingId / building | FK → Building | |
| subcontractorId / subcontractor | FK → Subcontractor | |
| checks | CheckItem[] | the checklist |
| visits | Visit[] | **count > 1 ⇒ repeat visit** |
| reworkReason | String? | why a rework was requested |
| createdAt, submittedAt?, closedAt? | DateTime | lifecycle timestamps |

**CheckItem** — one verification requirement on a job. `onDelete: Cascade` from Job.
| Field | Type | Notes |
|---|---|---|
| id | String @id cuid | PK |
| jobId / job | FK → Job (cascade delete) | |
| label / labelDe | String | EN (ops) / DE (installer) |
| type | String | PHOTO \| READING \| BOOLEAN |
| required | Boolean @default(true) | only required items block the gate |
| unit | String? | e.g. "bar", "°C" |
| expectedMin / expectedMax | Float? | valid range for READING |
| valueText | String? | reading value or "true"/"false" |
| photoData | String? | placeholder URL in the demo |
| done | Boolean @default(false) | installer marked it done |
| order | Int @default(0) | display order |

**Visit** — every dispatch to the building for this job. `onDelete: Cascade` from Job.
| Field | Type | Notes |
|---|---|---|
| id | String @id cuid | PK |
| jobId / job | FK → Job (cascade delete) | |
| date | DateTime @default(now()) | |
| reason | String | "Erstanfahrt" (first trip) \| "Nacharbeit: …" (rework trip) |

### Relationships (ER)

```
Subcontractor 1───* Job *───1 Building
                     │
                     ├───* CheckItem   (cascade delete)
                     └───* Visit       (cascade delete)
```

### Data flow & CRUD

- **Create:** only `prisma/seed.ts` creates Subcontractors, Buildings, Jobs, CheckItems, and
  initial Visits. At runtime, `requestRework` **creates** a new Visit.
- **Read:** pages read with `include` to pull relations in one query (e.g. ops page includes
  `checks, visits, building, subcontractor`).
- **Update:** `updateCheck` (a CheckItem + maybe Job status), `submitJob` / `verifyJob` /
  `requestRework` (Job status + timestamps).
- **Delete:** only in the seed's clean-slate phase (`deleteMany` in dependency order).

There is **no UI to create jobs or subcontractors** — the working set is entirely seeded.

---

## 8. API Analysis (Server Actions)

There are **no REST/GraphQL endpoints**. The entire write API is **four Next.js Server
Actions** in [src/app/actions.ts](src/app/actions.ts) (file starts with `"use server"`).
Reads happen directly inside Server Component pages via Prisma.

| Action | Inputs | Guard | Effect | Revalidates | Returns |
|---|---|---|---|---|---|
| `updateCheck` | `checkId`, `patch{done?, valueText?, photoData?}` | check exists; job status ∈ EDITABLE | update CheckItem; ASSIGNED→IN_PROGRESS | `/install/:id`, `/install` | void (throws on error) |
| `submitJob` | `jobId` | job exists; status ∈ EDITABLE; **gateState.canSubmit** | status→SUBMITTED, set submittedAt | `/install/:id`, `/install`, `/ops` | `{ok:true}` or `{ok:false,error}` |
| `verifyJob` | `jobId` | job exists; status === SUBMITTED | status→CLOSED, set closedAt | `/ops/jobs/:id`, `/ops` | void |
| `requestRework` | `jobId`, `reason` | job exists; status === SUBMITTED | **transaction:** status→REWORK + reworkReason **and** create Visit | `/ops/jobs/:id`, `/ops`, `/install` | void |

### Request → processing → response flow (example: submitJob)
1. **Request:** client invokes the action (an RPC over POST that Next wires automatically).
2. **Processing:** load job + checks → check editable status → recompute `gateState` server-side
   → if blocked, return error object; else update status and timestamp → `revalidatePath`.
3. **Response:** a serializable result object; the client either `router.refresh()` or shows
   the error.

### Authentication & validation logic
- **Authentication / authorization: none.** Any visitor can call any action. The installer
  and ops surfaces are distinguished only by URL, not by identity or role.
- **Validation:** business-rule validation only — existence checks, status-machine guards, and
  the gate. There is no input schema validation (e.g. no zod) on `reason`/`valueText`.

---

## 9. Business Logic

All core rules live in [src/lib/domain.ts](src/lib/domain.ts).

### Rule 1 — A check passes (`checkPasses`)
- Must be `done`. Then by type:
  - `BOOLEAN`: `valueText === "true"`.
  - `PHOTO`: `photoData` is non-empty.
  - `READING`: `valueText` parses to a number **and** lies within `[expectedMin, expectedMax]`
    (each bound applied only if present).

### Rule 2 — The gate (`gateState`)
- Consider only `required` checks. `blocking` = required checks that don't pass.
- `canSubmit = (blocking.length === 0) && (required.length > 0)`. (A job with zero required
  checks can never be submitted — a guard against empty checklists.)

### Rule 3 — Finished & first-time-fix (`metrics`)
- A job is **finished** if status ∈ `{VERIFIED, CLOSED}`.
- **First-time-fix** = finished jobs with `visits.length <= 1`.
- **firstTimeFixRate** = firstTimeFix / finishedJobs (0 if none finished).

### Rule 4 — Repeat visits & cost
- `reworkVisits` = Σ over **all** jobs of `max(0, visits.length - 1)` — i.e. every visit beyond
  the first, counted across the whole dataset (not just finished jobs).
- `estReworkCostEur = reworkVisits × 280` (`COST_PER_REVISIT_EUR = 280`).
- **Projection:** `reworkPerFinished = reworkVisits / finishedJobs`, then
  `reworkCostPer1000Units = round(reworkPerFinished × 1000 × 280)`. (Note the unit subtlety in
  §13 — this is "per 1,000 finished jobs," labeled "per 1,000 units.")

### Rule 5 — Worst driver (`topReworkDriver`)
- Build scorecards, total the rework cost; if zero, return null. Otherwise pick the
  subcontractor with the most rework visits and report its cost, its `costShare` of the total,
  and its first-time-fix rate.

### Rule 6 — Scorecards (`scorecards`)
- Group jobs by `subcontractorId`, run `metrics` per group, expose finished count,
  first-time-fix rate, rework visits, and total jobs.

### Formatting helpers
- `fmtPct(x)` → `"73%"`; `fmtEur(x)` → German-locale euro, no decimals (`"1.120 €"`).

### The state machine (in `actions.ts` + `EDITABLE_STATUSES`)
```
ASSIGNED → IN_PROGRESS → SUBMITTED → (VERIFIED→implicit) / CLOSED
                              └────────────► REWORK ──► (editable again)
EDITABLE_STATUSES = [ASSIGNED, IN_PROGRESS, REWORK]
```
(Note: the seed creates some `VERIFIED` jobs directly; the only runtime path from `SUBMITTED`
is `verifyJob`→CLOSED or `requestRework`→REWORK. `VERIFIED` exists mainly as a seeded state.)

---

## 10. Dependencies

From [package.json](package.json):

### Runtime dependencies
- **next (16.2.7)** — the framework. Remove it and there is no app: no routing, no rendering,
  no server actions.
- **react (19.2.4) / react-dom (19.2.4)** — the UI runtime. Required by Next; removing breaks
  every component.
- **@prisma/client (^6.19.3)** — the generated DB client the app imports for every query.
  Remove it and all data access breaks.

### Dev dependencies
- **prisma (^6.19.3)** — CLI + generator + migration/seed engine. Needed to `db push`,
  generate the client, and run the seed. Without it you can't create or evolve the DB.
- **tsx (^4.22.4)** — executes `prisma/seed.ts` (TS) directly (`prisma.seed` config). Remove
  it and `db:seed` fails.
- **typescript (^5), @types/node, @types/react, @types/react-dom** — typing. Removing breaks
  type-checking and the build's type step.
- **tailwindcss (^4) + @tailwindcss/postcss (^4)** — styling pipeline. Remove and the UI loses
  all styling (raw unstyled HTML).
- **eslint (^9) + eslint-config-next (16.2.7)** — linting only; removing doesn't break runtime
  but loses lint safety.

**What would break if removed (summary):** `next/react/react-dom/@prisma/client` → the app
doesn't run at all. `prisma/tsx` → you can't build the database or seed. `tailwind*` → no
styles. `typescript/@types` → build type errors. `eslint*` → no linting (safe at runtime).

---

## 11. Security

> ⚠️ This is a **demo**. Security is intentionally minimal. Treat the following as the audit
> you must address before any real deployment.

### Current state
- **Authentication: none.** No login, no sessions, no users table.
- **Authorization: none.** Anyone who can reach the URL can act as both an installer and ops —
  submitting jobs, verifying, and requesting rework. `DEPLOY.md` explicitly acknowledges this:
  "the demo lets anyone with the link click Verify/Rework/submit. That's fine for a sales demo."
- **Input validation:** only business rules (status guards, the gate). Free-text `reason` and
  `valueText` are stored without sanitization or schema validation. React escapes them on
  render, so stored-XSS risk in-app is low, but there's no length/format guard.
- **Server-side enforcement of the gate:** ✅ good — `submitJob` re-checks `gateState`, so a
  tampered client can't submit an incomplete job.
- **Database:** SQLite file `prisma/dev.db`. Prisma parameterizes queries, so **SQL injection
  is not a concern**.
- **Secrets:** only `DATABASE_URL` in `.env`, which is git-ignored (`.env*`).

### Potential vulnerabilities / risks to fix for production
1. **No auth/roles** — the #1 issue. Installers should only see/act on their own jobs; ops
   actions (verify/rework) must be restricted to ops users.
2. **No rate limiting / CSRF hardening beyond Next defaults** — server actions are POST RPCs;
   add auth + consider rate limits on mutations.
3. **No audit trail of *who* acted** — `verifyJob`/`requestRework` don't record an actor.
4. **No input validation library** — add `zod` to validate action inputs (reason length,
   numeric readings, allowed status transitions) at the boundary.
5. **Photo capture is faked** (`cam://…` / `seed://…`) — a real version needs authenticated,
   access-controlled blob storage and content validation.
6. **`force-dynamic` everywhere** — fine for a demo, but every request hits the DB; combined
   with no auth, it's trivially DoS-able.

---

## 12. Environment Configuration

### Environment variables
- **`DATABASE_URL`** — the only variable. Locally it is `file:./dev.db` (SQLite, in `.env`).
  For hosting, set it to a Postgres connection string (Neon) in Vercel.

### Local setup (from README)
```bash
npm install            # also runs "postinstall": prisma generate
npx prisma db push     # create the SQLite DB from schema.prisma
npm run db:seed        # load synthetic German demo data (tsx prisma/seed.ts)
npm run dev            # http://localhost:3000
```
Reset anytime: `npm run db:reset` (`prisma db push --force-reset && prisma db seed`).

### Scripts (package.json)
- `dev` → `next dev`
- `build` → `prisma generate && next build`
- `start` → `next start`
- `postinstall` → `prisma generate` (so the client exists after install / on Vercel)
- `lint` → `eslint`
- `db:reset` → wipe + reseed
- `db:seed` → seed only

### Deployment (from DEPLOY.md) — Vercel + Neon Postgres, ~15 min
1. Create a Neon Postgres project; copy the pooled connection string.
2. In `schema.prisma`, change `provider = "sqlite"` → `provider = "postgresql"` (the only code
   change; Prisma can't switch provider via env var).
3. From your machine: `export DATABASE_URL=…` then `npx prisma db push` and `npm run db:seed`.
4. `vercel`, add `DATABASE_URL` env var, `vercel --prod`. Build command:
   `prisma generate && next build` (the `postinstall` ensures generate runs on Vercel).
5. Smoke-test `/`, `/ops`, `/install`.

**Gotchas (from DEPLOY.md):** re-running the seed against a populated DB duplicates rows (use
`db:reset`); photos are simulated so no blob storage is needed; anyone with the link can mutate
data (re-seed between demos to keep it pristine); Neon free + Vercel Hobby = €0.

---

## 13. Code Quality Review

### Strengths
- **Clean separation of concerns.** Pure domain logic isolated from Prisma/React is exemplary
  and makes the gate testable and reusable.
- **Server-authoritative gate.** The client can't bypass `submitJob`'s re-check.
- **No needless dependencies.** The chart is hand-rolled SVG; no chart library, no state
  manager — appropriate for the scope.
- **Good comments** explaining *why* (e.g. the singleton Prisma client, the gate intent).
- **Consistent styling idiom** with Tailwind utilities; bilingual labels modeled in the schema.

### Code smells / technical debt
1. **`as unknown as JobLike[]` / `as unknown as CheckLike[]` casts everywhere.** Prisma's row
   types and the domain `*Like` types are kept separate, forcing double casts in every page and
   action. *Fix:* derive the `*Like` types from Prisma types, or use Prisma's generated types
   directly in domain signatures with a narrow input interface.
2. **Magic number `280` duplicated.** `COST_PER_REVISIT_EUR = 280` is defined in both
   `domain.ts` and `ReworkChart.tsx`. *Fix:* export it once from `domain.ts` and import it.
3. **Metric label vs. math mismatch.** `reworkCostPer1000Units` is computed per **finished
   job** (`reworkVisits / finishedJobs × 1000`) but labeled "per 1,000 **units**." Units
   (apartments) and jobs are different. *Fix:* either compute against summed `building.units`
   or relabel "per 1,000 jobs."
4. **`reworkVisits` counts all jobs but `firstTimeFix` only finished jobs.** Slight asymmetry
   that can confuse the displayed numbers (an open REWORK job adds to cost but not to the
   finished denominator). Decide one population and document it.
5. **No tests at all.** The pure domain layer is begging for unit tests.
6. **No job/subcontractor creation UI** — entirely seed-driven (fine for a demo, a gap for a product).
7. **Duplicated "editable status" literals.** `["ASSIGNED","IN_PROGRESS","REWORK"]` appears
   inline in `install/page.tsx` while `EDITABLE_STATUSES` exists in `domain.ts`. *Fix:* import
   the constant.
8. **`next.config.ts` is empty** and `public/` still has create-next-app default SVGs — minor cleanup.

### Best-practice suggestions
- Add `zod` validation at the action boundary.
- Add unit tests (Vitest) for `domain.ts` and an integration test for the actions.
- Introduce a typed status enum (string-union type) shared between schema usage and domain.
- Centralize all tunable business constants (cost per revisit, the 60% weak threshold) in one config.

---

## 14. Performance Analysis

### Current behavior
- Every page is `force-dynamic`, so **each request runs a fresh DB query**. With SQLite locally
  and a tiny dataset this is instant; at scale it removes all caching benefit.
- Reads use Prisma `include` to fetch relations in efficient joined queries (no N+1 in the
  page code — relations come back with the parent).
- Metrics are computed **in app memory** over the full job list (`metrics`, `scorecards`,
  `topReworkDriver`). For the demo's ~17 jobs this is trivial; it's O(jobs) per call but
  `scorecards` calls `metrics` per subcontractor and `topReworkDriver` calls `scorecards`
  again — some redundant recomputation per request.

### Bottlenecks at scale (hypothetical production)
1. **No caching + force-dynamic** → every dashboard load recomputes everything from the DB.
2. **Full-table scans for metrics** → `findMany()` with no pagination pulls *all* jobs +
   relations into memory to compute aggregates. With tens of thousands of jobs this is the main
   bottleneck.
3. **Repeated metric computation** → `metrics` is recomputed inside `scorecards` and again via
   `topReworkDriver` on the same render.

### Optimization opportunities
- **Push aggregates into SQL** (Prisma `groupBy`/`count`, or raw SQL) instead of loading all
  rows — compute first-time-fix and rework counts in the database.
- **Paginate the "All jobs" table** and load only a page at a time.
- **Cache the dashboard** with Next's incremental caching / `revalidateTag` instead of
  `force-dynamic`, invalidating on mutations (the actions already call `revalidatePath`).
- **Memoize** the shared `metrics`/`scorecards` result once per request and pass it down.
- Add DB indexes on `Job.status`, `Job.subcontractorId`, and `Visit.jobId` for the aggregate queries.

---

## 15. Learning Guide

### a) Files to study first (the spine)
1. [prisma/schema.prisma](prisma/schema.prisma) — learn the data shape and the status flow comment.
2. [src/lib/domain.ts](src/lib/domain.ts) — the gate + metrics; this is the whole brain.
3. [src/app/actions.ts](src/app/actions.ts) — how state changes and how the gate is enforced.

### b) Files to study next (how it surfaces)
4. [src/components/InstallerJob.tsx](src/components/InstallerJob.tsx) — live client gate UX.
5. [src/app/ops/page.tsx](src/app/ops/page.tsx) — turning metrics into a dashboard.
6. [src/app/ops/jobs/[id]/page.tsx](src/app/ops/jobs/[id]/page.tsx) + [OpsJobActions.tsx](src/components/OpsJobActions.tsx) — the review loop.
7. [prisma/seed.ts](prisma/seed.ts) — understand the demo narrative (good vs. bad subcontractor).
8. [src/app/install/page.tsx](src/app/install/page.tsx), [src/app/page.tsx](src/app/page.tsx), [layout.tsx](src/app/layout.tsx), [ReworkChart.tsx](src/components/ReworkChart.tsx).

### c) Concepts you must learn
- **Next.js App Router**: Server vs. Client Components, `"use server"` server actions,
  `revalidatePath`, `dynamic = "force-dynamic"`, async params (`params: Promise<...>`).
- **React 19**: `useTransition`, `useState`, `router.refresh()`, optimistic-feeling local state.
- **Prisma**: schema modeling, relations, `include`, `findMany/findUnique/update`,
  transactions, the dev singleton pattern, SQLite↔Postgres.
- **TypeScript**: shared domain types, type-only imports, the cost of the `as unknown as` casts.
- **Tailwind v4**: the `@import "tailwindcss"` + PostCSS plugin model.
- **The domain idea**: first-time-fix, repeat visits, the verification-gate pattern.

### d) Recommended learning order
1. Read the README to get the *why*. 2. Schema → domain → actions (the core triangle).
3. Run it locally and click through the demo path in the README. 4. Read the two client
components while watching the network/DB. 5. Read the ops page and trace one metric end-to-end.
6. Read the seed to see how the story is constructed. 7. Then attempt a small change (add a
check type or a KPI) to cement understanding.

---

## 16. Visual Diagrams

### Architecture (high level)
```mermaid
flowchart TB
  subgraph Browser
    LP["/ landing (page.tsx)"]
    INST["/install list + /install/:id"]
    OPS["/ops dashboard + /ops/jobs/:id"]
    IJ["InstallerJob (client)"]
    OJA["OpsJobActions (client)"]
  end
  subgraph Server["Next.js server"]
    ACT["actions.ts (server actions)"]
    DOM["lib/domain.ts (pure gate + metrics)"]
    DB["lib/db.ts (Prisma singleton)"]
  end
  SQLITE[("SQLite prisma/dev.db")]

  LP --> DOM
  OPS --> DOM
  INST --> DOM
  IJ -->|updateCheck / submitJob| ACT
  OJA -->|verifyJob / requestRework| ACT
  ACT --> DOM
  ACT --> DB
  LP --> DB
  OPS --> DB
  INST --> DB
  DB --> SQLITE
```

### Data flow — installer submits a job
```mermaid
sequenceDiagram
  participant U as Installer (browser)
  participant C as InstallerJob (client)
  participant A as submitJob (server action)
  participant G as domain.gateState
  participant DB as Prisma/SQLite
  U->>C: fill checks (reading/photo/bool)
  C->>C: gateState(checks) live → enable button
  U->>C: click "Abschließen & abschicken"
  C->>A: submitJob(jobId)
  A->>DB: load job + checks
  A->>G: gateState(checks) [server-authoritative]
  alt gate not satisfied
    A-->>C: { ok:false, error }
    C-->>U: show error
  else gate satisfied
    A->>DB: status=SUBMITTED, submittedAt=now
    A->>A: revalidatePath(/install*, /ops)
    A-->>C: { ok:true }
    C->>U: router.refresh()
  end
```

### Job state machine
```mermaid
stateDiagram-v2
  [*] --> ASSIGNED
  ASSIGNED --> IN_PROGRESS: first updateCheck
  IN_PROGRESS --> SUBMITTED: submitJob (gate passes)
  SUBMITTED --> CLOSED: verifyJob
  SUBMITTED --> REWORK: requestRework (+ new Visit)
  REWORK --> IN_PROGRESS: edit checks again
  REWORK --> SUBMITTED: resubmit
  VERIFIED --> [*]
  CLOSED --> [*]
```

### Feature interaction
```mermaid
flowchart LR
  SEED[seed.ts templates] --> CHECKS[CheckItem rows]
  CHECKS --> GATE[gateState]
  GATE --> SUBMIT[submitJob]
  SUBMIT --> REVIEW[ops review]
  REVIEW -->|verify| CLOSED
  REVIEW -->|rework| VISIT[new Visit]
  VISIT --> METRICS[metrics/scorecards]
  METRICS --> KPI[KPIs + Insight banner + chart]
```

### ER diagram
```mermaid
erDiagram
  Subcontractor ||--o{ Job : has
  Building ||--o{ Job : hosts
  Job ||--o{ CheckItem : requires
  Job ||--o{ Visit : logs
```

---

## 17. Deep Explanation Mode (file by file)

### src/lib/domain.ts ★★★
- **Purpose:** the entire business brain — the gate and all metrics, pure and dependency-free.
- **Key exports:**
  - Types: `CheckLike`, `VisitLike`, `JobLike` (the minimal shapes the logic needs).
  - Lookups: `STATUS_LABEL`, `STATUS_TONE`, `TYPE_LABEL`, `EDITABLE_STATUSES`.
  - `checkPasses(c)` → boolean: does one check satisfy its requirement.
  - `checkProblem(c)` → string|null: human reason a check fails (installer/ops hints).
  - `gateState(checks)` → `{requiredTotal, requiredPassing, blocking, canSubmit}`.
  - `metrics(jobs)` → all KPIs.
  - `topReworkDriver(jobs)` → worst subcontractor + cost share, or null.
  - `scorecards(jobs)` → per-subcontractor metrics.
  - `fmtPct`, `fmtEur` formatters.
- **Inputs/outputs:** plain arrays of `*Like` objects → plain numbers/objects. No I/O.
- **Dependencies:** none. **Execution:** called from pages (read path) and `submitJob` (write path).

### prisma/schema.prisma ★★
- **Purpose:** defines DB tables, relations, the status flow (in comments), cascade deletes.
- **Key models:** Subcontractor, Building, Job, CheckItem, Visit (see §7).
- **Execution:** consumed by `prisma generate` (builds `@prisma/client`) and `prisma db push`.

### prisma/seed.ts ★★
- **Purpose:** create the entire demo dataset and its narrative.
- **Key parts:** `TEMPLATES` (checklist per job type); `checksFor(type, fill, badReading)`
  materializes CheckItems and can deliberately produce an out-of-range reading; `job(opts)`
  helper creates a Job + its checks + visits. Subcontractor 1 (HeizProfi) is the seeded
  "problem performer" with multiple Nacharbeit visits; subs 0 and 3 are strong.
- **Inputs/outputs:** writes to the DB; prints counts.
- **Execution:** `tsx prisma/seed.ts` via `db:seed`/`db:reset`.

### src/lib/db.ts ★
- **Purpose:** a single shared `PrismaClient`, cached on `globalThis` outside production so dev
  hot-reload doesn't open many connections.
- **Output:** the `prisma` export used everywhere. **Dependency:** `@prisma/client`.

### src/app/actions.ts ★★
- **Purpose:** the only write API — `updateCheck`, `submitJob`, `verifyJob`, `requestRework`.
- **Key flows:** see §8. `requestRework` uses `prisma.$transaction` to atomically flip status
  and add a Visit. Every action calls `revalidatePath` to refresh cached routes.
- **Inputs/outputs:** ids + patches → DB mutations; `submitJob` returns an ok/error object.
- **Dependencies:** `prisma`, `domain` (`gateState`, `EDITABLE_STATUSES`), `revalidatePath`.

### src/app/layout.tsx ★
- **Purpose:** root HTML shell, global CSS import, header nav (logo + /ops + /install), footer,
  page metadata. Wraps all pages.

### src/app/page.tsx ★
- **Purpose:** landing/pitch. Reads all jobs, runs `metrics`, displays live KPI cards and the
  "per 1,000 installs" scaling statement. `Stat`/`Step` are local presentational components.

### src/app/install/page.tsx ★
- **Purpose:** installer job list (German). Splits jobs into "Offen" (editable) and
  "Abgeschlossen/in Prüfung," shows a per-job `requiredPassing/requiredTotal` count via
  `gateState`. Links to each job.

### src/app/install/[id]/page.tsx ★
- **Purpose:** single job. Loads job + checks (ordered), shows header + rework banner; if status
  is not editable, shows a locked message; otherwise renders `InstallerJob`.
- **Note:** uses Next 16 async `params: Promise<{id}>` (you must `await params`).

### src/components/InstallerJob.tsx ★★ (client)
- **Purpose:** the interactive checklist + locked submit. Local state mirrors the checks for
  instant feedback; `gateState(checks)` drives the progress bar and the disabled state of the
  submit button. `onReading/onToggle/onPhoto` update locally then `persist` via `updateCheck`
  inside `useTransition`. `onSubmit` calls `submitJob` and handles the result.
- **Inputs:** `jobId`, `initialChecks`, `locked`. **Outputs:** persisted check updates + submit.

### src/app/ops/page.tsx ★★
- **Purpose:** the dashboard. Reads jobs with all relations; computes `metrics`, `scorecards`,
  `topReworkDriver`; renders Insight banner, 4 KPI cards, the `ReworkChart`, the scorecards
  table (sorted worst-first, weak rows highlighted), and the all-jobs table (visits>1 in red).

### src/app/ops/jobs/[id]/page.tsx ★
- **Purpose:** job drill-down. Shows the full checklist with `checkPasses`/`checkProblem`
  badges, a repeat-visit warning if visits>1, the visit history timeline, and `OpsJobActions`.

### src/components/OpsJobActions.tsx ★ (client)
- **Purpose:** review controls, only when status is SUBMITTED. "Verify & close" → `verifyJob`.
  "Request rework" reveals a reason box → `requestRework`. Uses `useTransition` + `router.refresh`.

### src/components/ReworkChart.tsx ★
- **Purpose:** pure-SVG horizontal bar chart of rework € by subcontractor; red bars for weak
  performers; server-rendered, no chart dependency.

### src/components/StatusBadge.tsx
- **Purpose:** a colored status pill using `STATUS_LABEL`/`STATUS_TONE`.

### Config files
- `tsconfig.json` (path alias `@/* → src/*`, strict), `eslint.config.mjs`, `postcss.config.mjs`
  (Tailwind v4), `next.config.ts` (empty), `.env` (`DATABASE_URL`).

---

## 18. Developer Interview Mode (50 Q&A)

1. **What is FirstFix?** A demo SaaS for contractor quality management in heat-pump installs —
   a verification gate + ops analytics to kill repeat site visits.
2. **What's the one-line value prop?** An installer can't mark a job "done" until every required
   check passes on-site, so the avoidable second visit never gets scheduled.
3. **What German term is central?** *Mehrfachanfahrt* (repeat/return visit) / *Nacharbeiten* (rework).
4. **Who is the demo aimed at?** Ops/field-service leaders at German installers (PAUL Tech AG et al.).
5. **What framework?** Next.js 16 App Router with React 19.
6. **Where's the business logic?** `src/lib/domain.ts`, as pure functions.
7. **Why keep domain logic pure?** So the same gate runs live on the client and authoritatively on the server.
8. **What's the write API?** Four server actions in `src/app/actions.ts`. No REST/GraphQL.
9. **What database?** SQLite via Prisma locally; swap to Postgres for hosting.
10. **How do you swap to Postgres?** One line in `schema.prisma` (`provider`), per `DEPLOY.md`.
11. **What are the job statuses?** ASSIGNED, IN_PROGRESS, SUBMITTED, VERIFIED, REWORK, CLOSED.
12. **Which statuses are editable?** `EDITABLE_STATUSES = [ASSIGNED, IN_PROGRESS, REWORK]`.
13. **How does a job become IN_PROGRESS?** The first `updateCheck` flips ASSIGNED→IN_PROGRESS.
14. **What makes a job count as a repeat visit?** `visits.length > 1`.
15. **How is rework cost computed?** `reworkVisits × €280` (`COST_PER_REVISIT_EUR`).
16. **What is first-time-fix?** Finished jobs (VERIFIED/CLOSED) with ≤1 visit ÷ finished jobs.
17. **What does `gateState` return?** requiredTotal, requiredPassing, blocking[], canSubmit.
18. **Can a check be optional?** Yes (`required=false`); only required checks block the gate.
19. **How is a READING validated?** Numeric and within `[expectedMin, expectedMax]`.
20. **How is a PHOTO validated?** `photoData` non-empty (faked `cam://`/`seed://` URL in the demo).
21. **How is the submit gate enforced server-side?** `submitJob` re-runs `gateState`; blocked → error object.
22. **Why both client and server gate?** UX (live feedback) + integrity (can't be bypassed).
23. **What does `requestRework` do atomically?** Sets REWORK + reason and creates a Visit, in a transaction.
24. **Why a transaction there?** So the status change and the new visit always happen together.
25. **What invalidates the cache after a mutation?** `revalidatePath(...)` in each action.
26. **Why `dynamic = "force-dynamic"` on pages?** To always read fresh DB data (demo freshness).
27. **How are relations loaded?** Prisma `include` (single joined query, no N+1).
28. **Where do checklist templates live?** `TEMPLATES` in `prisma/seed.ts`.
29. **What are the three job types?** SURVEY, INSTALL, COMMISSION.
30. **Example range check?** Commissioning system pressure must be 1.0–2.0 bar.
31. **How is bilingual UX done?** CheckItem stores `label` (EN) + `labelDe` (DE); installer uses DE, ops EN.
32. **What renders the chart?** `ReworkChart.tsx` — pure inline SVG, no library.
33. **What's the Insight banner?** `topReworkDriver` naming the worst subcontractor + cost share.
34. **How are scorecards built?** Group jobs by subcontractor, run `metrics` per group.
35. **What's the "per 1,000 units" number?** `reworkPerFinished × 1000 × €280` (a scaling projection).
36. **Is there auth?** No — anyone with the link can do anything (documented in DEPLOY.md).
37. **SQL injection risk?** No — Prisma parameterizes queries.
38. **XSS risk?** Low — React escapes; but no input sanitization/validation library.
39. **How is the Prisma client reused in dev?** Singleton cached on `globalThis` (`src/lib/db.ts`).
40. **What runs the seed?** `tsx prisma/seed.ts` via the `prisma.seed` config.
41. **How do you reset the DB?** `npm run db:reset` (force-reset push + seed).
42. **What's in `public/`?** Default create-next-app SVGs (unused branding).
43. **What's the path alias?** `@/*` → `src/*` (tsconfig).
44. **Which Tailwind version?** v4, via `@import "tailwindcss"` + `@tailwindcss/postcss`.
45. **Why does AGENTS.md warn about Next.js?** This Next version has breaking changes vs. older docs.
46. **Biggest code smell?** The pervasive `as unknown as` casts between Prisma and `*Like` types.
47. **Duplicated constant?** `280` lives in both `domain.ts` and `ReworkChart.tsx`.
48. **Are there tests?** None — the pure domain layer should be unit-tested.
49. **Main scaling bottleneck?** `force-dynamic` + loading all jobs to compute metrics in memory.
50. **First production must-do?** Add authentication & role-based authorization.

---

## 19. Project Summary

### 30 seconds
FirstFix is a heat-pump installation quality tool: installers can't close a job until every
required photo, reading, and sign-off passes an on-site verification gate, so the costly
"second visit" never happens. Ops gets a live dashboard of first-time-fix rate, rework cost,
and which subcontractors are worst.

### 2 minutes
It's a Next.js 16 / React 19 / Prisma + SQLite demo with two surfaces in one codebase: a
mobile German installer app (`/install`) and an English ops dashboard (`/ops`), plus a pitch
landing page (`/`). The core is a pure verification gate in `src/lib/domain.ts` that runs both
on the client (live submit-button locking) and the server (authoritative enforcement in the
`submitJob` action). Jobs move through a status machine (ASSIGNED→IN_PROGRESS→SUBMITTED→
CLOSED/REWORK); requesting rework creates an extra "Visit," and any job with more than one
visit counts as a repeat visit. Metrics (first-time-fix, rework €, projection per 1,000 units,
per-subcontractor scorecards, the worst-driver Insight banner) are derived from those visits.
It's deployable to Vercel + Neon Postgres with a one-line provider change.

### 5 minutes
Add the *why* and the *how it's wired*: it was built as a sales prototype targeting PAUL Tech
AG, which named subcontractor rework as a cost leak. The data model (Subcontractor, Building,
Job, CheckItem, Visit) makes two things first-class: first-time-fix and an enforceable gate.
Each job type has a checklist template (in the seed) materialized into CheckItems; the
installer fills them with live feedback from `gateState`; the server re-checks the gate before
accepting a submission. Ops reviews submitted jobs and either verifies (→CLOSED) or requests
rework (→REWORK + a new Visit, in a transaction). The dashboard computes everything in memory
from the job list via `metrics`/`scorecards`/`topReworkDriver` and renders KPIs, a hand-rolled
SVG cost chart, and scorecards. There's no auth (by design for a demo), every page is
`force-dynamic`, and the README ships a 3-minute demo script. Known debt: type casts between
Prisma and domain types, a duplicated cost constant, a label/units mismatch in the projection,
and no tests.

### Technical interview level
"FirstFix is a single Next.js 16 App Router app. The architecture separates a pure domain layer
(`domain.ts`) from data access (Prisma server actions) and presentation (Server Components with
two Client Components). The key design decision is isolating the verification gate as pure
functions so it executes identically on client (UX) and server (integrity) — the server is the
source of truth via `submitJob` re-running `gateState`. Writes go exclusively through four
server actions that guard a status state machine and call `revalidatePath`. `requestRework`
uses a Prisma transaction to atomically transition status and append a Visit, and the Visit
count is the single signal behind all rework metrics. The metrics layer is in-memory aggregation
over the job set — fine for a demo, but the obvious scaling refactor is pushing aggregates into
SQL and replacing `force-dynamic` with tag-based caching. Production gaps are auth/authz, input
validation (add zod), real blob storage for photos, and tests for the pure domain layer."

---

## 20. Hidden Knowledge

Things not obvious from skimming the code:

1. **The whole demo is a sales artifact, not just an app.** `OUTREACH.md`,
   `YOUR-ACTION-PLAN.md`, `DEPLOY.md`, and `pitch/index.html` reveal the real goal: land a
   15-minute call with PAUL Tech AG (which named this exact cost leak in its FY2024 report).
   The €280 figure and the "per 1,000 units" framing exist to make a sales ROI argument.
2. **The data tells a deliberate story.** In `seed.ts`, subcontractor 1 ("HeizProfi Montage
   UG", Berlin) is hand-crafted to be the villain — multiple Nacharbeit visits, a REWORK job
   with a deliberately out-of-range reading (`badReading: true`). The Insight banner is
   *engineered* to point at it during the demo. Subs 0 and 3 are the "good" foils.
3. **`badReading` plants a gate failure on purpose.** In `checksFor`, when `badReading` is set,
   the first reading is pushed to `max + (max-min)` — out of range but `done`, so the gate flags
   it. This is the live "watch the submit button stay locked" moment in the demo script.
4. **The gate's `required.length > 0` clause is a subtle safety net** — a job with no required
   checks can never be submitted, preventing an "empty checklist = instantly closeable" bug.
5. **`reworkVisits` counts across ALL jobs, but first-time-fix only across finished jobs.** This
   asymmetry means an open REWORK job inflates cost without affecting the FTF denominator — by
   design (cost is "incurred now"), but worth knowing when numbers look off.
6. **The "per 1,000 units" KPI is actually per 1,000 finished *jobs*,** not per 1,000 building
   units. The `Building.units` field is never used in that calculation. It's a presentational
   simplification.
7. **Photos and the DB are entirely faked/synthetic.** `photoData` is `cam://timestamp` (client)
   or `seed://photo-placeholder` (seed); `checkPasses` only checks the string is non-empty. No
   upload, no storage.
8. **Next.js 16 changed `params` to a Promise.** Both dynamic pages `await params` — a real
   breaking change from older Next.js that `AGENTS.md` warns about.
9. **Provider swap is the only code change to go to Postgres** — Prisma can't switch provider via
   env var, so `DEPLOY.md` documents the single-line edit. Keep a sqlite branch for local zero-setup.
10. **`force-dynamic` on every page is intentional demo behavior** — it guarantees freshly seeded
    data shows immediately, at the cost of all caching.

---

## 21. WHAT SHOULD I DO NEXT

This is the practical engineering roadmap. Do it roughly in this order.

### Step 0 — Run it and trace it (today, ~1 hour)
1. `npm install && npx prisma db push && npm run db:seed && npm run dev`.
2. Walk the README demo path. Open `/ops`, read the Insight banner; open a REWORK job; switch to
   `/install`, open the ASSIGNED Commissioning job, try to submit with an out-of-range reading and
   watch the button stay locked; complete it; verify it in `/ops`.
3. Set a breakpoint / `console.log` in `gateState` and `submitJob` to *see* the dual gate fire.

### Step 1 — Pay down the safe technical debt (½ day)
- **De-duplicate `COST_PER_REVISIT_EUR`:** export it from `domain.ts`, import it in `ReworkChart.tsx`.
- **Use `EDITABLE_STATUSES`** in `src/app/install/page.tsx` instead of the inline literal.
- **Fix the metric label:** either compute the projection against summed `building.units` or rename
  the KPI to "per 1,000 jobs." Decide and document which population `reworkVisits` uses.
- **Kill the `as unknown as` casts:** derive `JobLike`/`CheckLike` from Prisma's generated types
  (e.g. `Prisma.JobGetPayload<{include: {...}}>`) so reads are type-safe end to end.

### Step 2 — Add tests (½–1 day)
- Add **Vitest**. Unit-test `domain.ts` thoroughly: `checkPasses` for each type and edge ranges,
  `gateState` (including the empty-required case), `metrics` (FTF math, cost, projection),
  `scorecards`, `topReworkDriver` (incl. the null-when-no-rework case).
- Add one integration test per server action against a throwaway SQLite DB.

### Step 3 — Make it real: authentication & roles (1–2 days)
- Add auth (e.g. Auth.js / Clerk). Introduce a `User` model with roles: `INSTALLER`, `OPS`.
- Restrict installers to their own jobs; restrict `verifyJob`/`requestRework` to OPS.
- Record the acting user on each mutation (audit trail) — add `actedBy`/timestamps.

### Step 4 — Harden inputs (½ day)
- Add **zod** schemas validated at the top of every server action (ids, `reason` length, numeric
  `valueText`, allowed status transitions). Reject bad input before touching the DB.

### Step 5 — Real photo capture (1–2 days)
- Replace the `cam://` placeholder with authenticated uploads to blob storage (Vercel Blob / S3).
  Store the URL in `photoData`; validate content type/size; gate on a real, retrievable asset.

### Step 6 — Performance for scale (1–2 days)
- Replace in-memory aggregation with SQL: use Prisma `groupBy`/`count` for FTF and rework counts.
- Paginate the "All jobs" table.
- Replace `force-dynamic` with cached pages + `revalidateTag`, invalidated by the existing
  mutations. Add DB indexes on `Job.status`, `Job.subcontractorId`, `Visit.jobId`.

### Step 7 — Product features (pick by customer feedback)
- Job & subcontractor **creation/management UI** (today everything is seed-only).
- **CSV / PDF export** of scorecards for procurement.
- **Date-range and region filters** on the dashboard.
- **Configurable checklist templates** per customer (move `TEMPLATES` into the DB).
- **Notifications** to the subcontractor when rework is requested.
- **i18n** properly (extract hardcoded strings; the data already carries DE/EN labels).

### Step 8 — Deploy properly (½ day)
- Follow `DEPLOY.md`: Neon Postgres + Vercel, switch the Prisma provider, set `DATABASE_URL`.
- Move from `prisma db push` to **migrations** (`prisma migrate`) for a real schema history.
- Separate seed data from production; never auto-seed prod.

### Step 9 — CI/CD & quality gates (½ day)
- GitHub Actions: install → `prisma generate` → typecheck → `eslint` → `vitest` → build on every PR.
- Add Prettier; run lint+format in CI. Block merge on red.
- Add preview deployments per PR (Vercel does this automatically once linked).

### Step 10 — Observability & ops (ongoing)
- Add error tracking (Sentry) and basic request/DB metrics.
- Add structured logging in the server actions.

### Advanced concepts to learn next (based on this project)
- **SQL aggregation & query performance** (this is the most valuable next skill here).
- **Next.js caching model** (`revalidateTag`, ISR) vs. `force-dynamic`.
- **AuthN/AuthZ patterns** (sessions, RBAC, row-level security).
- **Prisma migrations** and multi-environment DB workflows.
- **Schema-driven validation** (zod) and end-to-end type safety.
- **File uploads & object storage** with access control.
- **Testing strategy** for server actions / RSC apps.

### How to turn this into a production-grade system (summary)
Auth + roles + audit → input validation → real photo storage → SQL-side metrics + caching +
pagination → migrations + CI/CD + preview deploys → observability → configurable, multi-tenant
checklist templates. Each step is independent and shippable; do them in the order above and the
demo becomes a defensible product.

---

*End of FirstFix complete documentation (English).*
