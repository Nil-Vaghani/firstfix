import type { Metadata, Viewport } from "next";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { ShellHeader, ShellFooter } from "@/components/ui/Shell";
import { validateEnv } from "@/lib/env";
import "./globals.css";

if (typeof window === "undefined") {
  validateEnv();
}

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "FirstFix — Contractor Quality for Heat-Pump Rollouts",
  description:
    "Make repeat site visits and rework impossible to hide. A verification gate for field installs, plus first-time-fix analytics and subcontractor scorecards.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FirstFix",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <ShellHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </main>
        <ShellFooter />
      </body>
    </html>
  );
}
