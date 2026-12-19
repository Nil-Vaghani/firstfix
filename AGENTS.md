# AGENTS.md — FirstFix agent & contributor conventions

## Repo identity
FirstFix — Contractor Quality Management for clean-energy heat-pump rollouts.
Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS v4, Motion,
Prisma 6 / PostgreSQL, Cloudflare R2, Auth.js (NextAuth v5), Jest + Playwright,
deployed on Vercel.

Surfaces: `/install` (mobile field installer), `/ops` (desktop operations),
`/login`, `/register`, `/privacy`, `/terms`.

## Core commands (read from package.json — do not guess)
- `npm run dev` — `next dev --webpack`
- `npm run build` — `prisma generate && next build`
- `npm start` — `next start`
- `npm run lint` — `eslint`
- `npm test` — `jest --runInBand`
- `npm run test:e2e:layout` — `playwright test e2e/installer-layout.spec.ts`
- `npx tsc --noEmit` — typecheck
- `npm run db:migrate:dev` — `prisma migrate dev`
- `npm run db:seed` — seed demo data (db-guard first)
- `npm run db:reset` — guard + reset + seed
- `npm run db:studio` — prisma studio
- `npm run db:push` — guard + push
- `npm run db:migrate:deploy` — `prisma migrate deploy`
- `npm run db:migrate:status` — `prisma migrate status`
- `npm run db:generate` — `prisma generate`

Before touching code: read README.md for problem/solution, demo accounts, and
security posture. See `docs/decisions/README.md` for Architecture Decision Records
and `docs/reference/openapi.yaml` for REST API contracts.
Before any UI work: read PRODUCT.md and DESIGN.md first. Reference engineering
standards: `docs/Premium Frontend Engineering With AI.pdf` (local reference, not in the repo).

## Coding conventions
- App Router (`src/app/`), feature folders under `src/features/{installer,landing,ops}`.
- Tailwind CSS v4 design tokens; no arbitrary values without a token.
- Server actions in `src/app/actions.ts` / `src/app/auth-actions.ts`.
- Prisma `$transaction` for the verification gate — server-enforced, never client-only.
- Every query/mutation scoped to `organizationId` from the verified session (tenant isolation, no IDOR).
- Form validation with zod.
- Lucide icons only; no custom SVG icon libraries unless added to dependencies.
- Typography: `text-rendering: geometricPrecision` on `html` (prevents Satoshi `T`/`t` advance-width snapping); `word-spacing: 0.14em` on Clash Display headings; use Satoshi + `tabular-nums` for readings, KPIs, and job IDs.

## Two-pass workflow (UI work)
- Pass 1 = plan only: surface, section order, tokens used, focal motion, missing assets. Stop and wait for approval.
- Pass 2 = build one route / section at a time. Keep edits scoped to the requested route/component.

## Verification gate rules (non-negotiable)
1. The submission gate is evaluated client-side for reactive feedback AND
   server-side in `prisma.$transaction` (`submitJob`, `verifyJob`, `requestRework`).
2. No client-side bypass or network race may mark an incomplete job as submitted.
3. Gate state: locked → unlocked (focal motion, CSS only, see DESIGN.md motion policy).

## UI definition of done
- Lint (`npm run lint`) + typecheck (`npx tsc --noEmit`) + tests (`npm test`) pass.
- Browser check at 375px and 1440px: no horizontal overflow, no console errors, keyboard Tab through the key flow, reduced-motion respected.
- Report what was verified vs not verified.
- Keep edits scoped to the requested route/component.

## Claims policy
- Marketing/copy may only mention features that exist in code.
- Mark any unverified claim, metric, customer, or logo as `[VERIFY]`.
- Never invent metrics, customers, or logos.
- Audit current landing claims against the codebase before repeating them:
  offline PWA, SHA-256, EXIF/GPS, audit logs, dual sign-off — see PRODUCT.md audit log.

## Forbidden defaults (may be overridden only with a stated reason in the PR)
- gradient text
- glow / pulse effects
- `backdrop-blur` on every card
- eyebrow pills above headings
- fake window chrome in mockups
- nested cards
- `transition: all`
- un-gated hover (use `@media (hover:hover)` and `(pointer:fine)`)
- 3D / scroll libraries
- motion effects not tied to an effects budget line

## Effects budget
- 3D / motion is permitted ONLY when a line exists in the effects budget.
- Focal motion (approved): submit gate locked → unlocked, CSS only.
- Loading skeletons (`src/components/ui/Skeletons.tsx`): `animate-pulse` is permitted as a loading indicator exception and is disabled under `prefers-reduced-motion: reduce`.
- Respect `prefers-reduced-motion`.

## PR / commit conventions
- Concise, imperative commit messages matching repo style (`git log --oneline`).
- Stage only intended files; never commit secrets or `.env`.
- Lint + typecheck + tests must pass before review request.

## Safety
- No secrets in code or docs. Demo credentials live only in README.md (local/dev).
- `.env` from `.env.example`; `DATABASE_URL` and `NEXTAUTH_SECRET` required.
