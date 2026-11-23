import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FirstFix — Contractor Quality for Clean Energy",
    short_name: "FirstFix",
    description: "Quality gate and verification SaaS for heat-pump and clean-energy installations.",
    start_url: "/install",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#059669",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
