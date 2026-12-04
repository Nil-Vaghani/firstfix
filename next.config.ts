import type { NextConfig } from "next";

const r2Origin = process.env.R2_ACCOUNT_ID
  ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
  : "";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Content Security Policy - narrow allowlist based on app requirements
          // - 'self' for scripts/styles
          // - data: for inline images (avatars, etc.)
          // - R2 bucket for photo uploads (connect-src) and views (img-src)
          // - 'unsafe-inline' only for Tailwind CSS
          {
            key: "Content-Security-Policy",
            // Collapse interior whitespace: HTTP header values must be a
            // single line (a bare `.trim()` leaves newlines, which makes Node
            // reject every response with ERR_INVALID_CHAR).
            value: `
              default-src 'self';
              script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""};
              style-src 'self' 'unsafe-inline';
              img-src 'self' data:${r2Origin ? ` ${r2Origin}` : ""};
              font-src 'self';
              connect-src 'self'${r2Origin ? ` ${r2Origin}` : ""}${process.env.NODE_ENV === "development" ? " ws: wss:" : ""};
              frame-ancestors 'none';
              base-uri 'self';
              form-action 'self';
            `
              .replace(/\s+/g, " ")
              .trim(),
          },
          // HTTP Strict Transport Security
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          // MIME-type sniffing protection
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          // Referrer policy
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          // Frame embedding restriction (clickjacking protection)
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          // Permissions Policy - restrict sensitive browser features.
          // camera=(self) is deliberate: the installer photo-capture UI
          // (getUserMedia in PhotoInput) is a core first-party feature, so
          // the same origin is allowed while every other origin is denied.
          // All other sensors stay fully disabled.
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
