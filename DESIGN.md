# DESIGN.md — FirstFix visual language

## Brand
- Primary brand color: **deep navy ink**. Not green.
- **Green** is reserved ONLY for PASS / verified states.
- **Amber** = review / open. **Rose** = rework / blocked / out-of-range. **Neutral** = assigned / closed.
- Semantic color use is strict; no decorative color.

## Colors & design tokens (exact values)
All pairs estimated against WCAG; flagged items need a contrast-tool pass before shipping.

| Token | Value | Use | Contrast (est.) |
|---|---|---|---|
| color-brand-navy | `#0f172a` | primary brand, headings | ~12:1 on white ✓ |
| color-ink | `#0f172a` | body / main text | ~12:1 on white ✓ |
| color-body | `#475569` | secondary body text | ~6.8:1 on white ✓ |
| color-muted | `#64748b` | captions, labels, meta | ~4.5:1 on white [VERIFY — borderline] |
| color-surface | `#ffffff` | card / panel backgrounds | n/a |
| color-surface-subtle | `#f8fafc` | section backgrounds | n/a |
| color-border-hairline | `#e2e8f0` | 1px borders | n/a |
| color-pass-green | `#047857` | PASS / verified state | ~4.6:1 on white [VERIFY] |
| color-review-amber | `#92400e` | review state | ~4.6:1 on white [VERIFY] |
| color-rework-rose | `#be123c` | rework / blocked state | ~4.6:1 on white [VERIFY] |
| color-focus-ring | `#2563eb` | keyboard focus ring | ~5.0:1 on white ✓ |

Existing status colors in `globals.css` (pass-green `#047857`, review-amber `#92400e`, rework-rose `#be123c`) are reused where they pass contrast. Every text/background pair must meet 4.5:1 for normal text and 3:1 for large text and UI components before shipping; mark failures [VERIFY].

Radius scale: 4 (sm), 8 (md), 12 (lg), 16 (xl).
Spacing scale — 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80.
`@theme` layout/type tokens (`src/app/globals.css`): `text-display-lg` (56/64), `text-display-md` (40/48), `text-h1-ops` (36/44), `text-h1-mobile` (32/40), `text-h2-landing` (30/38), `min-w-table-ops`, `min-w-table-scorecard`, `min-w-col-driver`, `min-w-search-box`.
Elevation — hairline borders only by default. ONE soft shadow token allowed for modals/popovers. No glow, no shadow stacking, no blur chroma.

## Fonts (self-hosted)
- Headings: **Clash Display** (`word-spacing: 0.14em`)
- Body & Readings: **Satoshi** (`text-rendering: geometricPrecision` on `html` to prevent `T`/`t` advance-width snapping; `tabular-nums` for readings/KPIs/IDs)

## Type scale (per surface)
### `/install` (mobile)
- Display: Clash Display, 40px / 48 line, 700 (hero only)
- H1: Clash Display, 32px / 40 line, 700
- H2: Clash Display, 24px / 32 line, 600
- H3: Clash Display, 20px / 28 line, 600
- Body: Satoshi, **14px min** / 22 line, 400
- Caption: Satoshi, 12px / 16 line, 400, color-muted
- Readings / KPIs: Satoshi, 20px / 28 line, 700, `font-variant-numeric: tabular-nums`

### `/ops` (desktop)
- Display: Clash Display, 48px / 56 line, 700
- H1: Clash Display, 36px / 44 line, 700
- H2: Clash Display, 28px / 36 line, 600
- H3: Clash Display, 22px / 30 line, 600
- Body: Satoshi, 14px / 22 line, 400
- Caption: Satoshi, 12px / 16 line, 400, color-muted
- Readings / KPIs: Satoshi, 18px / 24 line, 700, `font-variant-numeric: tabular-nums`

### Landing
- Display: Clash Display, 56px / 64 line, 700
- H1: Clash Display, 40px / 48 line, 700
- H2: Clash Display, 30px / 38 line, 600
- Body: Satoshi, 16px / 26 line, 400
- Caption: Satoshi, 13px / 20 line, 400, color-muted

Readings / KPI values everywhere: `font-variant-numeric: tabular-nums` so columns align.

## Surfaces
### `/install` — mobile field installer
- Mobile-first, glove-friendly: **44px+ touch targets**.
- High contrast (navy ink on white / near-white).
- Minimal motion. One focal motion: submit gate locked → unlocked (CSS only).
- Readable outdoors; large meter-reading inputs; photo upload affordances.

### `/ops` — desktop operations
- Desktop-first, dense, numbers-first.
- FTF rates, callback costs ($), contractor scorecards in compact tables.
- Same token scale; denser spacing, smaller touch targets acceptable.

### Landing — audience: ops managers / rollout leads (not engineers)
- One primary CTA + one secondary CTA only. No equal-weight dual hero buttons.
- Hero shows **real product UI with NO window chrome**.
- Vary section layouts; no repeated 3-column cards; no repeated `01/02/03` numbering.
- Show the gate demo **once** (hero OR sandbox, not both).
- ROI calculator must show its assumptions and label output **"illustrative"**.
- No "1-click" / auto-login claims unless auto-login is built.

## Components
- Buttons: filled navy (primary), outline (secondary), ghost (tertiary).
- Status chips: green PASS, amber REVIEW, rose REWORK/BLOCKED.
- Cards: hairline border, white fill, no glow, no backdrop-blur default.
- Inputs: 44px+ height on `/install`, clear focus states.
- No eyebrow pills above headings. No nested cards. No gradient text.

## Motion / focal-motion spec
- 3D / motion permitted ONLY with an effects-budget line.
- **Focal motion (approved):** submit gate locked → unlocked, CSS only.
  - Duration: `<=300ms`
  - Properties: `transform` / `opacity` only
  - Easing: `ease-out cubic-bezier(0.23, 1, 0.32, 1)`
  - Visual: lock icon → check mark; button becomes enabled
  - Exception: the shared `Button` primitive's `150ms` `background-color` transition on `disabled -> enabled` is permitted alongside the `240ms` `transform` / `opacity` focal motion
  - `prefers-reduced-motion`: instant state change, no animation
- Respect `prefers-reduced-motion`; no `transition: all`; no scroll libraries.
- Loading skeletons (`src/components/ui/Skeletons.tsx`): `animate-pulse` is permitted as a loading indicator exception and is disabled under `prefers-reduced-motion: reduce`.
- No glow / pulse / backdrop-blur-on-every-card defaults.
- Hover only under `@media (hover:hover)` and `(pointer:fine)`.

## Accessibility
- Minimum 14px body on `/install`; 4.5:1 contrast minimum (3:1 large text / UI).
- Focus-visible states on all interactive elements.
- Touch targets 44px+ on mobile.
- Reduced-motion respected globally.

## globals.css migration (do before UI work)
Remove / replace these existing globals.css entries:
- `gradient-heading`, `gradient-accent` — remove (no gradient text)
- `ambient-glow`, `pulse-glow`, `shimmer-btn` — remove (no glow/pulse/shimmer)
- `shadow-brumm-*` — remove; elevation is hairline by default, ONE soft shadow token for modals/popovers only
- `card-premium`, `glass-panel` blur — remove (hairline border cards, no backdrop-blur)
- `bento-frame` — remove (no bento grid)
- Body radial gradients + dot grid — remove (flat surface colors)
- `html letter-spacing` — remove (rely on type scale)
- Gate all `:hover` rules under `@media (hover:hover) and (pointer:fine)`
- Replace every `transition: all` with explicit property lists
