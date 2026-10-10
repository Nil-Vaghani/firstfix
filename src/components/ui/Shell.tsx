"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { shellCopyForPath, shellActiveForPath } from "@/lib/shell-copy";

/**
 * Route-aware shared shell (Phase D).
 * English on /ops*, German on /install*. Brand unchanged, routes
 * unchanged. `usePathname` resolves correctly during SSR for the
 * force-dynamic product routes; statically prerendered routes (/, auth)
 * are English in every render, so no hydration flicker.
 */
export function ShellHeader() {
  const pathname = usePathname();
  const copy = shellCopyForPath(pathname);
  const active = shellActiveForPath(pathname);

  const linkCls = (isActive: boolean) =>
    `rounded-md px-3 py-1.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 ${
      isActive
        ? "bg-slate-100 text-slate-900"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-md font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
        >
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-600 text-sm font-bold text-white" aria-hidden="true">F</span>
          FirstFix
        </Link>
        <nav aria-label={copy.navLabel} className="flex items-center gap-1 text-sm">
          <Link href="/ops" aria-current={active === "ops" ? "page" : undefined} className={linkCls(active === "ops")}>
            {copy.opsLink}
          </Link>
          <Link href="/install" aria-current={active === "install" ? "page" : undefined} className={linkCls(active === "install")}>
            {copy.installLink}
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function ShellFooter() {
  const pathname = usePathname();
  const copy = shellCopyForPath(pathname);

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-3 text-xs text-slate-500">
        {copy.footer}
      </div>
    </footer>
  );
}
