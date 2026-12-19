"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { shellCopyForPath, shellActiveForPath } from "@/lib/shell-copy";
import { brand } from "@/lib/brand";
import { getContactEmail } from "@/lib/contact";
import { ensureCsrfToken } from "@/lib/csrf-client";
import { logoutAction } from "@/app/auth-actions";

/**
 * Route-aware shared shell (Phase D).
 * English on /ops*, German on /install*. Brand unchanged, routes
 * unchanged. `usePathname` resolves correctly during SSR for the
 * force-dynamic product routes; statically prerendered routes (/, auth)
 * are English in every render, so no hydration flicker.
 */
const OPS_ROLES = new Set(["OPS", "ORG_ADMIN", "SUPER_ADMIN"]);

export function ShellHeader({ userRole = null }: { userRole?: string | null }) {
  const headerRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const copy = shellCopyForPath(pathname);
  const active = shellActiveForPath(pathname);
  const isLanding = pathname === "/";
  const showLogout = Boolean(pathname?.startsWith("/ops") || pathname?.startsWith("/install"));
  const isLoggedOutAuthPage =
    userRole === null &&
    (pathname === "/login" || pathname === "/register" || pathname === "/reset-password");
  const showOpsLink = !isLoggedOutAuthPage && (userRole === null || OPS_ROLES.has(userRole));
  const showInstallLink = !isLoggedOutAuthPage;

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const syncHeight = () => {
      document.documentElement.style.setProperty("--header-height", `${el.getBoundingClientRect().height}px`);
    };
    syncHeight();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isLanding]);

  if (isLanding) {
    return null;
  }

  const linkCls = (isActive: boolean) =>
    `inline-flex min-h-11 items-center rounded-xl px-2.5 sm:px-3.5 py-2 text-sm font-semibold tracking-tight transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
      isActive
        ? "bg-brand-navy text-white"
        : "text-body hover:bg-slate-100 hover:text-ink"
    }`;

  return (
    <header ref={headerRef} className="sticky top-0 z-40 border-b border-border-hairline bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 sm:gap-x-4 gap-y-2 px-3 sm:px-4 py-2">
        <Link
          href="/"
          className="group flex min-h-11 items-center gap-2 sm:gap-3 rounded-xl font-semibold tracking-tight text-ink transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-navy text-white" aria-hidden="true">
            <Check className="h-4.5 w-4.5" strokeWidth={3} />
          </span>
          <span className="text-base font-bold tracking-tight text-ink">{brand.name}</span>
        </Link>
        <nav aria-label={copy.navLabel} className="flex flex-wrap items-center justify-end gap-1.5 text-sm">
          {showOpsLink && (
            <Link href="/ops" aria-current={active === "ops" ? "page" : undefined} className={linkCls(active === "ops")}>
              {copy.opsLink}
            </Link>
          )}
          {showInstallLink && (
            <Link href="/install" aria-current={active === "install" ? "page" : undefined} className={linkCls(active === "install")}>
              {copy.installLink}
            </Link>
          )}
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
        <span role="alert" className="ml-1 text-xs text-rework-rose">
          {error}
        </span>
      ) : null}
    </>
  );
}

export function ShellMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") {
    return <main className="w-full flex-1">{children}</main>;
  }
  return <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>;
}

export function ShellFooter() {
  const pathname = usePathname();
  const copy = shellCopyForPath(pathname);
  const contactEmail = getContactEmail();

  if (pathname === "/") {
    return null;
  }

  return (
    <footer className="mt-auto border-t border-border-hairline bg-surface py-5 text-sm text-body">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
        <span>{copy.footer}</span>
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <Link href="/privacy" className="inline-flex min-h-11 items-center rounded-lg px-2 hover:text-ink transition-colors">
            Privacy
          </Link>
          <span className="text-muted" aria-hidden="true">·</span>
          <Link href="/terms" className="inline-flex min-h-11 items-center rounded-lg px-2 hover:text-ink transition-colors">
            Terms &amp; Legal Notice
          </Link>
          {contactEmail && (
            <>
              <span className="text-muted" aria-hidden="true">·</span>
              <a href={`mailto:${contactEmail}`} className="inline-flex min-h-11 items-center rounded-lg px-2 hover:text-ink transition-colors">
                Contact
              </a>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
