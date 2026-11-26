import type { Metadata, Viewport } from "next";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { ShellHeader, ShellFooter } from "@/components/ui/Shell";
import { getServerSession } from "@/lib/server-auth";
import { validateEnv } from "@/lib/env";
import "./globals.css";

if (typeof window === "undefined") {
  validateEnv();
}

export const viewport: Viewport = {
  themeColor: "#0f172a",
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

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getServerSession();
  const userRole = session?.user.role ?? null;

  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preload" href="/fonts/satoshi-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/satoshi-500.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/satoshi-700.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/clash-display-600.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/clash-display-700.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full flex flex-col bg-surface-subtle text-ink">
        <ShellHeader userRole={userRole} />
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
