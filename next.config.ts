import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Content Security Policy - narrow allowlist based on app requirements
          // - 'self' for scripts/styles
          // - data: for inline images (avatars, etc.)
          // - R2 bucket for photo uploads/views
          // - 'unsafe-inline' only for Tailwind CSS
          {
            key: "Content-Security-Policy",
            // Collapse interior whitespace: HTTP header values must be a
            // single line (a bare `.trim()` leaves newlines, which makes Node
            // reject every response with ERR_INVALID_CHAR).
            value: `
              default-src 'self';
              script-src 'self' 'unsafe-inline' https://js.stripe.com;
              style-src 'self' 'unsafe-inline';
              img-src 'self' data: https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com;
              font-src 'self';
              connect-src 'self';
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
    ];
  },
};

export default nextConfig;
