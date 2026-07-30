import type { Metadata } from "next";
import Link from "next/link";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { validateEnv } from "@/lib/env";
import "./globals.css";

if (typeof window === "undefined") {
  validateEnv();
}

export const metadata: Metadata = {
  title: "FirstFix — Contractor Quality for Heat-Pump Rollouts",
  description:
    "Make repeat site visits and rework impossible to hide. A verification gate for field installs, plus first-time-fix analytics and subcontractor scorecards.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-600 text-sm font-bold text-white">F</span>
              FirstFix
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link href="/ops" className="rounded-md px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                Ops dashboard
              </Link>
              <Link href="/install" className="rounded-md px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                Installer app
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-3 text-xs text-slate-400">
            FirstFix — demo build. Synthetic data only.
          </div>
        </footer>
      </body>
    </html>
  );
}
