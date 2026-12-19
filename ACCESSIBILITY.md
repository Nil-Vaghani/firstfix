# Accessibility Statement

FirstFix targets **WCAG 2.2 Level AA** conformance across all primary user surfaces (`/`, `/login`, `/register`, `/install`, `/ops`).

## Implemented Standards

- **Keyboard & Focus:** All interactive controls use visible `:focus-visible` indicators (`--color-focus-ring`), sticky headers set `scroll-padding-top`, and checklist items use `scroll-mt-24`.
- **Touch Targets:** Mobile field controls on `/install` and navigation links enforce `min-h-11` (`44px+`).
- **Color & Contrast:** Brand and semantic status tokens (`#0f172a`, `#047857`, `#92400e`, `#be123c`) are paired with text/icon indicators rather than color alone.
- **Reduced Motion:** `prefers-reduced-motion: reduce` disables non-essential animations and transitions globally in `src/app/globals.css`.

## Reporting Accessibility Barriers

If you encounter an accessibility barrier, please open an issue at [GitHub Issues](https://github.com/Nil-Vaghani/firstfix/issues/new/choose) with the route URL, browser/assistive-technology details, and steps to reproduce.
