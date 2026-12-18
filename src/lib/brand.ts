/**
 * Centralized white-label brand configuration.
 *
 * Override via NEXT_PUBLIC_BRAND_* / NEXT_PUBLIC_APP_URL / FROM_EMAIL
 * environment variables without forking or editing application source files.
 */

const DEFAULT_APP_URL = "https://firstfix.app";

function resolveAppUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return DEFAULT_APP_URL;
  return raw.replace(/\/+$/, "");
}

function resolveDomain(appUrl: string): string {
  try {
    return new URL(appUrl).hostname;
  } catch {
    return "firstfix.app";
  }
}

const appUrl = resolveAppUrl();
const domain = resolveDomain(appUrl);
const name = process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "FirstFix";
const tagline =
  process.env.NEXT_PUBLIC_BRAND_TAGLINE?.trim() ||
  "Contractor Quality for Heat-Pump Rollouts";
const supportEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";
const primaryColor =
  process.env.NEXT_PUBLIC_BRAND_PRIMARY_COLOR?.trim() || "#0f172a";
const accentColor =
  process.env.NEXT_PUBLIC_BRAND_ACCENT_COLOR?.trim() || "#047857";

export const brand = {
  name,
  tagline,
  appUrl,
  domain,
  supportEmail,
  fromEmail:
    (typeof window === "undefined" ? process.env.FROM_EMAIL?.trim() : undefined) ||
    `${name} <noreply@${domain}>`,
  logoUrl: process.env.NEXT_PUBLIC_BRAND_LOGO_URL?.trim() || null,
  logoAlt: `${name} logo`,
  primaryColor,
  accentColor,
  emailTheme: {
    bodyText: "#333333",
    cardBg: "#f8fafc",
    headingText: "#111827",
    paragraphText: "#374151",
    mutedText: "#6b7280",
    footerText: "#9ca3af",
    divider: "#e5e7eb",
    buttonText: "#ffffff",
  },
  legalUrls: {
    privacy: "/privacy",
    terms: "/terms",
  },
} as const;
