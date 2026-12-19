import type { Metadata, Viewport } from "next";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { ShellHeader, ShellMain, ShellFooter } from "@/components/ui/Shell";
import { getServerSession } from "@/lib/server-auth";
import { validateEnv } from "@/lib/env";
import { brand } from "@/lib/brand";
import "./globals.css";

if (typeof window === "undefined") {
  validateEnv();
}

export const viewport: Viewport = {
  themeColor: brand.primaryColor,
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(brand.appUrl),
  title: {
    default: `${brand.name} — ${brand.tagline}`,
    template: `%s | ${brand.name}`,
  },
  description:
    "Make repeat site visits and rework impossible to hide. A verification gate for field installs, plus first-time-fix analytics and subcontractor scorecards.",
  openGraph: {
    type: "website",
    siteName: brand.name,
    title: `${brand.name} — ${brand.tagline}`,
    description:
      "Server-enforced verification gates for field installs, first-time-fix analytics, and subcontractor scorecards.",
    url: brand.appUrl,
  },
  twitter: {
    card: "summary",
    title: `${brand.name} — ${brand.tagline}`,
    description:
      "Server-enforced verification gates for field installs, first-time-fix analytics, and subcontractor scorecards.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: brand.name,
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
        <ShellMain>
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </ShellMain>
        <ShellFooter />
      </body>
    </html>
  );
}
