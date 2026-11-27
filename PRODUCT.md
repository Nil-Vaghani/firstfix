# PRODUCT.md — FirstFix

## One-liner
Zero avoidable return visits: FirstFix enforces a strict, server-side
transactional verification gate that blocks installers from submitting jobs
until every required photo, meter reading, and sign-off is verified on-site —
turning subcontractor quality into transparent, actionable metrics.

## Problem
Heat-pump and clean-energy installations suffer high return-visit rates
(~$280 per repeat truck roll) due to missing photos, improper flow
temperatures, uninsulated pipework, or unrecorded hydraulic balancing.

## Solution
1. **Field Installer Mobile App (`/install`)**: Mobile-first workflow. Sensor
   readings (pressure, flow temperature) range-checked live against technical
   thresholds. Mandatory high-resolution photo uploads validated via Cloudflare
   R2. Submission gate locked until 100% of required checks pass.
2. **Operations Dashboard (`/ops`)**: Portfolio visibility up to date on every load.
   First-time-fix (FTF) rates, avoidable return-visit counts, total callback
   costs ($), automated partner contractor scorecards identifying primary
   rework drivers.
3. **Formal Commissioning Protocol**: Generate and print standardized handover
   and warranty sign-off certificates with one click.

## Users & roles
- Field Installer — `/install`: mobile verification checklist, meter readings,
  photos.
- Operations Manager — `/ops`: FTF rate, callback costs, contractor scorecards
  & review.
- Organization Admin — `/ops`: full tenant management, contractor dispatch,
  organization settings.

## Demo accounts
See README.md (1-click demo logins), local development only. Never in this
file; never in production.

## Success metrics
- First-time-fix (FTF) rate [%]
- Avoidable return-visit count
- Total callback cost ($)
- Contractor scorecard / rework driver distribution

## Claims policy
Marketing copy may only mention features that exist in code. Unverified items
are marked `[VERIFY]`. Never invent metrics, customers, or logos.

Rule: unverified claims are removed from the landing until built.

Landing-claim audit (final state — every landing claim is Verified or removed):
| Claim | Evidence file:line | Verdict |
|---|---|---|
| Server-enforced verification gate (blocks incomplete jobs on-site) | `src/lib/domain.ts:88` (`gateState`), `src/app/actions.ts:251` (`prisma.$transaction` in `submitJob`), `src/app/ci-postgres-coverage.test.ts:400` | Verified |
| Photo validation & unique server-generated keys (5 MB limit, magic-bytes inspection) | `src/lib/storage.ts:107` (UUID key), `src/lib/storage.ts:38` (MIME types), `src/lib/storage.ts:45` (5 MB limit), `src/lib/storage.ts:162` (magic bytes), `src/features/landing/components/FaqSection.tsx:9` | Verified |
| Range-checked sensor readings live against thresholds | `src/lib/domain.ts:27` (`checkPasses` for `READING`), `src/lib/domain.ts:50` (`checkProblem`), `src/features/installer/components/CheckInputs/ReadingInput.tsx:42`, `src/features/landing/components/Hero.tsx:23` | Verified |
| First-Time-Fix rates and contractor scorecards up to date on every load | `src/lib/domain.ts:168` (`metrics` FTF formula), `src/lib/domain.ts:192` (`scorecards`), `src/app/ops/page.tsx:57` | Verified |
| Avoided callback cost calculator ($280 / callback baseline) | `src/lib/domain.ts:163` (`REWORK_COST_USD = 280`), `src/features/landing/components/SavingsCalculator.tsx:18,21-27` (editable assumptions, illustrative output) | Verified |
| Offline-Resilient Mobile PWA | Removed from landing copy (`src/app/page.tsx`) | Removed |
| SHA-256 hash validation | Removed from landing copy (`src/app/page.tsx`) | Removed |
| EXIF / GPS geotagging | Removed from landing copy (`src/app/page.tsx`) | Removed |
| Dual sign-off | Removed from landing copy (`src/app/page.tsx`) | Removed |
| Immutable photo storage | Removed from landing copy (commit `0fdf0a7`, replaced with validated unique keys) | Removed |
| Subsidy / warranty compliance guarantee | Removed from landing copy (`src/app/page.tsx`) | Removed |

All of the above require code verification before being repeated in copy.

## Marketing audience & tone
- Buyer: ops / rollout leads at installer companies (not engineers).
- Benefit language; no stack jargon (no PostgreSQL, tenant isolation, etc.) in hero copy.

## Landing conversion goal (decided)
- Primary CTA: "Try the live demo" → opens the ops dashboard demo in one click. If auto-login isn't built, label it "Sign in to the demo" instead of "1-click".
- Secondary: "See the installer app" as outline/text link.
- Bottom of page: "Request a pilot" section with a mailto link or a 3-field form (name, company, email). Do not build backend for this yet.
- Remove equal-weight dual hero buttons. Remove the "Instant Demo / 1-Click role preview" label unless auto-login exists.

## Non-goals / out of scope
- Consumer-facing homeowner app
- IoT device integration beyond manual meter readings
- Accounting / invoicing
- 3D visualizations or motion effects outside the effects budget
