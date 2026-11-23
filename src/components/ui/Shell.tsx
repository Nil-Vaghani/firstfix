"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { shellCopyForPath, shellActiveForPath } from "@/lib/shell-copy";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { logoutAction } from "@/app/auth-actions";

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
  const showLogout = Boolean(pathname?.startsWith("/ops") || pathname?.startsWith("/install"));

  const linkCls = (isActive: boolean) =>
    `inline-flex min-h-9 items-center rounded-xl px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 ${
      isActive
        ? "bg-slate-900 text-white shadow-xs font-semibold"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98]"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl shadow-[0_1px_0_0_rgba(255,255,255,1)_inset,0_1px_3px_0_rgba(15,23,42,0.03)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
        <Link
          href="/"
          className="group flex min-h-11 items-center gap-3 rounded-xl font-semibold tracking-tight text-slate-900 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-md shadow-emerald-500/25 ring-1 ring-emerald-500/20 transition-all duration-200 group-hover:scale-105 group-hover:shadow-emerald-500/40" aria-hidden="true">
            <Check className="h-4.5 w-4.5" strokeWidth={3} />
          </span>
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold tracking-tight text-slate-900">FirstFix</span>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-inset ring-emerald-200/70">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Quality Gate
            </span>
          </div>
        </Link>
        <nav aria-label={copy.navLabel} className="flex flex-wrap items-center justify-end gap-1.5 text-sm">
          <Link href="/ops" aria-current={active === "ops" ? "page" : undefined} className={linkCls(active === "ops")}>
            {copy.opsLink}
          </Link>
          <Link href="/install" aria-current={active === "install" ? "page" : undefined} className={linkCls(active === "install")}>
            {copy.installLink}
          </Link>
          {showLogout && (
            <LogoutButton label={copy.logout} buttonClassName={linkCls(false)} />
          )}
        </nav>
      </div>
    </header>
  );
}

/**
 * Visible sign-out control for every authenticated shell route.
 *
 * Uses the existing supported mechanism (`logoutAction`): CSRF-checked
 * server action that deletes the session row and clears the session
 * cookie, then returns `{ redirectTo: "/login" }`. The client navigates
 * there only on success and refreshes, so a failed sign-out never fakes
 * a logged-out state. Pending and failure states are announced inline.
 */
export function LogoutButton({ label, buttonClassName }: { label: string; buttonClassName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onLogout() {
    setError(null);
    start(async () => {
      const csrfToken = await ensureCsrfToken();
      if (!csrfToken) {
        setError("Logout unavailable right now. Please reload and try again.");
        return;
      }
      const res = await logoutAction(csrfToken);
      if (res.success) {
        router.push("/login");
        router.refresh();
      } else {
        setError("Logout failed. Please try again.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={onLogout}
        disabled={pending}
        className={`${buttonClassName} cursor-pointer disabled:cursor-wait disabled:opacity-60`}
      >
        {pending ? `${label} …` : label}
      </button>
      {error ? (
        <span role="alert" className="ml-1 text-xs text-rose-700">
          {error}
        </span>
      ) : null}
    </>
  );
}

export function ShellFooter() {
  const pathname = usePathname();
  const copy = shellCopyForPath(pathname);

  return (
    <footer className="mt-auto border-t border-slate-200/80 bg-white py-4 text-xs text-slate-500">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
        <span>{copy.footer}</span>
        <div className="flex items-center gap-3">
          <Link href="/privacy" className="hover:text-slate-800 transition-colors">
            Privacy
          </Link>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-slate-800 transition-colors">
            Terms & Legal Notice
          </Link>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-slate-400">Quality-Gate SaaS</span>
        </div>
      </div>
    </footer>
  );
}
