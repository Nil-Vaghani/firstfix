import { defineConfig } from "@playwright/test";

/**
 * Phase 6.27 — minimal Playwright setup for automated installer-layout checks.
 * Browser tests run against an explicit base URL (local production build or a
 * verified Preview deployment). Credentials are never stored here; they come
 * from environment variables read by the spec file.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    // Traces capture request headers: keep them for local runs, but disable
    // via E2E_TRACE=off whenever a bypass secret is in play so the secret can
    // never persist in a trace file.
    trace: (process.env.E2E_TRACE as "off" | undefined) ?? "retain-on-failure",
  },
});
