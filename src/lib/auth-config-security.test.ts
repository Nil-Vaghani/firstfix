/**
 * Phase 7.6 regression tests — Auth.js deployment configuration.
 *
 * Pins the secure, explicit setup for the real Preview/Production
 * environments: host trust for Vercel's edge, env-sourced secret (never a
 * literal, never logged), secure cookies in production, the 30-day JWT
 * session, and a consistent legacy SameSite policy.
 */
import { authConfig } from "./auth-config";
import { getSessionCookieOptions } from "./auth";

jest.mock("next-auth", () => ({
  __esModule: true,
  default: jest.fn(() => ({})),
}));

jest.mock("@auth/prisma-adapter", () => ({
  PrismaAdapter: jest.fn(() => ({})),
}));

jest.mock("next-auth/providers/credentials", () => ({
  __esModule: true,
  default: jest.fn((opts: Record<string, unknown>) => ({ id: "credentials", ...opts })),
}));

jest.mock("@/lib/db", () => ({
  prisma: {},
}));

jest.mock("@/lib/auth", () => {
  const actual = jest.requireActual("@/lib/auth");
  return {
    ...actual,
    validateCredentials: jest.fn(),
  };
});

jest.mock("@/lib/login-throttle", () => ({
  checkLoginAllowed: jest.fn(),
}));

jest.mock("@/lib/rate-limit", () => ({
  getClientIpFromHeaders: jest.fn(),
}));

import * as fs from "fs";
import * as path from "path";

describe("Auth.js deployment configuration", () => {
  it("trusts the edge host (required behind Vercel Preview/Production)", () => {
    expect(authConfig.trustHost).toBe(true);
  });

  it("sources the session secret from the environment (AUTH_SECRET first)", () => {
    expect(authConfig.secret).toBe(process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET);
  });

  it("contains no hardcoded secret material", () => {
    const src = fs.readFileSync(path.join(__dirname, "auth-config.ts"), "utf8");
    expect(src).not.toMatch(/secret\s*:\s*["'][^"']+["']/);
    expect(src).not.toMatch(/rand\s*-base64|openssl/i);
  });

  it("uses secure cookies exactly in production (Preview-safe)", () => {
    expect(authConfig.useSecureCookies).toBe(process.env.NODE_ENV === "production");
  });

  it("keeps the 30-day JWT session required by the Credentials provider", () => {
    expect(authConfig.session?.strategy).toBe("jwt");
    expect(authConfig.session?.maxAge).toBe(60 * 60 * 24 * 30);
  });
});

describe("legacy session cookie policy (consistent SameSite)", () => {
  it("marks the session cookie HttpOnly + Strict + path-scoped", () => {
    const opts = getSessionCookieOptions(false);
    expect(opts).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/" });
    expect(opts.maxAge).toBe(60 * 60 * 24 * 30);
  });

  it("extends expiry for remember-me without weakening flags", () => {
    const opts = getSessionCookieOptions(true);
    expect(opts).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/" });
    expect(opts.maxAge).toBe(60 * 60 * 24 * 365);
  });
});
