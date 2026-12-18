"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Menu, X } from "lucide-react";
import { brand } from "@/lib/brand";

const NAV_ANCHORS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#calculator", label: "Calculator" },
  { href: "#faq", label: "FAQ" },
] as const;

export function LandingHeader() {
  const headerRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const syncHeight = () => {
      document.documentElement.style.setProperty(
        "--header-height",
        `${el.getBoundingClientRect().height}px`
      );
    };
    syncHeight();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-border-hairline bg-surface"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2.5 rounded-lg text-ink transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-navy text-white"
            aria-hidden="true"
          >
            <Check className="h-4.5 w-4.5" strokeWidth={3} />
          </span>
          <span className="font-heading text-lg font-bold tracking-tight text-ink">
            {brand.name}
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-2 md:flex"
        >
          {NAV_ANCHORS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="ff-footer-nudge inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-ink motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/login"
            className="ff-footer-nudge inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-ink motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            Sign in
          </Link>
          <Link
            href="/login?callbackUrl=%2Fops"
            className="ff-footer-nudge inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 ease-out hover:bg-slate-800 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            Try the live demo
          </Link>
        </div>

        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-drawer"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border-hairline bg-surface text-ink md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
        >
          {menuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {menuOpen && (
        <div
          id="landing-mobile-drawer"
          className="ff-mobile-drawer border-t border-border-hairline bg-surface px-4 pb-5 pt-3 md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ANCHORS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="ff-footer-nudge -mx-3 inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-ink motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex flex-col gap-2.5 border-t border-border-hairline pt-4">
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="ff-footer-nudge inline-flex min-h-11 items-center justify-center rounded-xl bg-surface px-4 text-sm font-semibold text-slate-700 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-ink motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                Sign in
              </Link>
              <Link
                href="/login?callbackUrl=%2Fops"
                onClick={() => setMenuOpen(false)}
                className="ff-footer-nudge inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-4 text-sm font-semibold text-white transition-[transform,background-color] duration-150 ease-out hover:bg-slate-800 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                Try the live demo
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
