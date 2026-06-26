# FirstFix — Contractor Quality Management for Heat-Pump Rollouts

A working demo of a SaaS tool that attacks the single cost-leak PAUL Tech AG named in its
audited FY2024 report: **subcontractor rework and repeat site visits
(*Nacharbeiten und Mehrfachanfahrten*)** as installation volume scales.

> **The idea in one line:** an installer cannot mark a job "done" until every required
> photo, meter reading and sign-off passes a verification gate on-site — so the second
> (avoidable) visit never gets scheduled. Operations then sees first-time-fix rate,
> the euro cost of repeat visits, and which subcontractors are driving them.

## What's in the demo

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

## Tech

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Prisma 6 + SQLite · React server actions.
The verification gate and metrics live in pure functions in `src/lib/domain.ts` (server-
and client-side, so the installer gets live feedback and the server still enforces the rule).

## Run locally

```bash
npm install
npx prisma db push      # create the SQLite database from the schema
npm run db:seed         # load realistic synthetic German data
npm run dev             # http://localhost:3000
```

To reset the data at any time: `npm run db:reset`.

## Suggested demo path (3 minutes)

1. **Ops dashboard** → start at the **Insight banner** ("X is driving N% of your rework cost") —
   the tool has already done the analysis for them. Then the KPIs: first-time-fix rate, repeat
   visits, **€ rework cost**, and **projected rework per 1,000 units** (the scaling story).
2. **Rework-cost chart + scorecards** → the red bar / red row (HeizProfi Montage) — a subcontractor
   with low first-time-fix and multiple return visits, surfaced by data, not anecdote.
3. Open a **repeat-visit job** → show the visit history (Erstanfahrt + Nacharbeit) and the
   rework reason.
4. Switch to the **Installer app** → open an open job (e.g. a Commissioning), try to submit
   with a missing photo or an out-of-range pressure reading → **submission is blocked**.
5. Complete the checks → submit → back in **Ops**, **Verify & close** the job.
6. Close: *"This gate is why the second visit never gets booked — and the dashboard turns
   subcontractor quality into a number procurement can act on."*

## Notes

- All data is synthetic. Photo capture is simulated (no real upload) for the demo.
- SQLite is used for zero-setup local running; swap `datasource db` to PostgreSQL for a
  hosted/Vercel deployment.
