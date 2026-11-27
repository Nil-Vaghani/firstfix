# QA & Automated Verification Tooling

This directory contains automated audit and smoke-testing scripts used to verify production quality, accessibility, security boundaries, and copy claims across FirstFix.

---

## 1. Contrast & Accessibility Audit (`contrast_audit.mjs`)

Evaluates computed foreground and effective composite background colors of all visible text elements across the 6 primary surfaces:
- `/` (Landing)
- `/login` (Authentication)
- `/install` (Field Installer dashboard)
- `/install/[id]` (Job checklist & submission gate)
- `/ops` (Operations manager portfolio & scorecards)
- `/ops/jobs/[id]` (Quality review & commissioning certificate)

Computes exact WCAG 2.1 relative luminance and contrast ratios using canvas sRGB conversion (handling `lab()`, `oklch()`, `rgb()`, `hsl()`), reports the 10 lowest ratios per route, and cross-checks the DOM with Axe-Core (`axe.min.js`).

### Usage
```bash
# Ensure server is running on :3000
node scripts/qa/contrast_audit.mjs
```

---

## 2. Production Smoke Test (`production_smoke_test.mjs`)

Runs end-to-end against an optimized production build (`npm run build && npm start`) with demo mode disabled (`NEXT_PUBLIC_DEMO_MODE` and `DEMO_MODE` unset).

Tests 5 critical security invariants:
1. **Account Lockout**: 5 consecutive invalid passwords trigger a 15-minute lockout; valid password during active lockout is rejected.
2. **Installer RBAC Boundary**: An installer session navigating to `/ops` is forbidden and redirected to `/login?reason=insufficient_permissions`.
3. **Ops Role Hierarchy**: An operations manager session can access `/install` to inspect field checklists.
4. **Unauthenticated Route Protection**: Anonymous GET to `/ops` and protected job routes redirect to `/login`; unauthenticated API calls return 401/403.
5. **CSRF Enforcement**: Mutations to `/api/photos/confirm` without a valid `x-csrf-token` header are rejected with `403 Forbidden`.

### Usage
```bash
# Build and start production server with flag off:
DATABASE_URL="postgresql://postgres@localhost:5432/firstfix_test" npm run build
DATABASE_URL="postgresql://postgres@localhost:5432/firstfix_test" npm start

# In a separate shell, run the smoke suite:
DATABASE_URL="postgresql://postgres@localhost:5432/firstfix_test" node scripts/qa/production_smoke_test.mjs
```

---

## 3. Marketing Claims Consistency Scanner (`grep_claims.py`)

Scans landing copy, manifest, metadata, emails, certificate templates, and documentation for unverified or obsolete technical claims (`PWA`, `offline`, `install to home screen`, `subsidy`, `warranty`, `immutable`, `tamper`, `audit`, `geotag`, `EXIF`, `SHA`, `dual sign-off`, `industry`).

### Usage
```bash
python3 scripts/qa/grep_claims.py
```
