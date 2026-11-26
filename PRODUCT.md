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
2. **Operations Dashboard (`/ops`)**: Real-time portfolio visibility.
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
| Claim | Status | File evidence |
|---|---|---|
| Offline-Resilient Mobile PWA | Removed | Removed from landing copy |
| SHA-256 | Removed | Not claimed on landing |
| EXIF / GPS geotagged | Removed | Removed from landing copy |
| Audit logs | Removed | Not claimed on landing |
| Dual sign-off | Removed | Not found in codebase |
| Validated unique server-generated keys | Verified | `src/lib/storage.ts` & `src/app/api/photos/confirm/route.ts`; `Hero.tsx` ("Photo validated"), `FaqSection.tsx` |
| Subsidy / Warranty Ready | Removed | Removed unverified subsidy/warranty claims from landing |
| FAQ "customize tolerances per heat pump model" | Verified | `src/features/landing/components/FaqSection.tsx` (explains configurable min/max tolerances per check item) |
| ">90% FTF target" | Verified | `src/app/ops/page.tsx`, `src/features/ops/components/ScorecardTable.tsx` |
| "$280 industry-standard" | Verified | `src/lib/domain.ts` (`REWORK_COST_USD = 280`), `src/features/landing/components/SavingsCalculator.tsx` |
| "18% industry average" | Verified | `src/features/landing/components/SavingsCalculator.tsx` (editable default assumption, labeled illustrative) |
| ROI calculator "83% reduction" | Removed | Not claimed; calculator output labeled illustrative |
| "1-Click" / auto-login | Removed | Landing CTA labeled "Try the live demo" -> `/login` |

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
