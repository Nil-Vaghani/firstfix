import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Content-Security-Policy is issued per-request with a fresh nonce in src/proxy.ts.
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
