/**
 * Shared-shell copy by route (Phase D).
 *
 * The root layout renders one header/footer for both product experiences:
 * `/ops*` stays English, `/install*` is German. Pure helpers are
 * unit-tested in `shell-copy.test.ts`; the client `Shell` component picks
 * the locale via `usePathname` (correct during SSR for the force-dynamic
 * product routes, and all statically prerendered routes are English).
 */

import { brand } from "./brand";

export type ShellLang = "en" | "de";

export function shellLangForPath(
  _pathname: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): ShellLang {
  return env.NEXT_PUBLIC_LOCALE?.trim().toLowerCase() === "de" ? "de" : "en";
}

interface ShellCopy {
  navLabel: string;
  opsLink: string;
  installLink: string;
  logout: string;
  footer: string;
}

export const shellCopy: Record<ShellLang, ShellCopy> = {
  en: {
    navLabel: "Primary",
    opsLink: "Ops dashboard",
    installLink: "Installer app",
    logout: "Logout",
    footer: `${brand.name} · Quality Gate & Commissioning for Clean-Energy Heating`,
  },
  de: {
    navLabel: "Hauptnavigation",
    opsLink: "Operations",
    installLink: "Montage-App",
    logout: "Abmelden",
    footer: `${brand.name} · Qualitätsprüfung & Inbetriebnahme für Wärmepumpen`,
  },
};

export function shellCopyForPath(
  pathname: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): ShellCopy {
  return shellCopy[shellLangForPath(pathname, env)];
}

/** Which shell nav entry matches the current route (for aria-current). */
export function shellActiveForPath(pathname: string | null | undefined): "ops" | "install" | null {
  if (!pathname) return null;
  if (pathname === "/ops" || pathname.startsWith("/ops/")) return "ops";
  if (pathname === "/install" || pathname.startsWith("/install/")) return "install";
  return null;
}
