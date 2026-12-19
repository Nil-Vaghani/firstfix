# White-Labeling Guide

All brand strings, workspace domains, and transactional email colors are centralized in `src/lib/brand.ts` and configured via environment variables without forking.

| Variable | Purpose | Default |
|---|---|---|
| `NEXT_PUBLIC_BRAND_NAME` | Application & email title | `FirstFix` |
| `NEXT_PUBLIC_BRAND_TAGLINE` | Metadata & email footer tagline | `Contractor Quality for Heat-Pump Rollouts` |
| `NEXT_PUBLIC_APP_URL` | Canonical URL & derived workspace domain | `https://firstfix.app` |
| `NEXT_PUBLIC_BRAND_PRIMARY_COLOR` | Email header/CTA button color | `#0f172a` |
| `NEXT_PUBLIC_BRAND_ACCENT_COLOR` | Accent color | `#047857` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Support & legal contact email | unset |
| `FROM_EMAIL` | Transactional sender address | `<Name> <noreply@domain>` |
