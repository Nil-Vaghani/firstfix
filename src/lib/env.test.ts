import {
  isEmailVerificationRequired,
  isProduction,
  isPublicRegistrationAllowed,
  validateEnv,
} from "./env";

describe("validateEnv", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalNextAuthSecret = process.env.NEXTAUTH_SECRET;
  const originalDirectDatabaseUrl = process.env.DIRECT_DATABASE_URL;
  const originalNextPublicAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const originalVercelEnv = process.env.VERCEL_ENV;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    if (originalNextAuthSecret === undefined) {
      delete process.env.NEXTAUTH_SECRET;
    } else {
      process.env.NEXTAUTH_SECRET = originalNextAuthSecret;
    }
    if (originalDirectDatabaseUrl === undefined) {
      delete process.env.DIRECT_DATABASE_URL;
    } else {
      process.env.DIRECT_DATABASE_URL = originalDirectDatabaseUrl;
    }
    if (originalNextPublicAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalNextPublicAppUrl;
    }
    if (originalVercelEnv === undefined) {
      delete process.env.VERCEL_ENV;
    } else {
      process.env.VERCEL_ENV = originalVercelEnv;
    }
  });

  it("throws when the database URL is missing", () => {
    delete process.env.DATABASE_URL;

    expect(() => validateEnv()).toThrow("Missing required environment variables: DATABASE_URL");
  });

  it("throws when the NEXTAUTH_SECRET is missing", () => {
    // Database URL is set by global setup; only remove NEXTAUTH_SECRET.
    delete process.env.NEXTAUTH_SECRET;

    expect(() => validateEnv()).toThrow("Missing required environment variables: NEXTAUTH_SECRET");
  });

  it("does not throw when both DATABASE_URL and NEXTAUTH_SECRET are present", () => {
    delete process.env.VERCEL_ENV;
    process.env.DATABASE_URL = "file:./dev.db";
    process.env.NEXTAUTH_SECRET = "test-secret-key-at-least-32-chars";

    expect(() => validateEnv()).not.toThrow();
  });

  it("requires DIRECT_DATABASE_URL and NEXT_PUBLIC_APP_URL when VERCEL_ENV=production", () => {
    process.env.VERCEL_ENV = "production";
    process.env.DATABASE_URL = "postgresql://user:pass@host:5432/firstfix";
    process.env.NEXTAUTH_SECRET = "test-secret-key-at-least-32-chars";
    delete process.env.DIRECT_DATABASE_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;

    expect(() => validateEnv()).toThrow(
      "Missing required environment variables: DIRECT_DATABASE_URL, NEXT_PUBLIC_APP_URL",
    );

    process.env.DIRECT_DATABASE_URL = "postgresql://user:pass@host:5432/firstfix";
    process.env.NEXT_PUBLIC_APP_URL = "https://firstfix.app";
    expect(() => validateEnv()).not.toThrow();
  });

  it("treats NODE_ENV=production as production even without VERCEL_ENV", () => {
    delete process.env.VERCEL_ENV;
    expect(isProduction({ NODE_ENV: "production" })).toBe(true);
    expect(isProduction({ VERCEL_ENV: "production" })).toBe(true);
    expect(isProduction({ NODE_ENV: "development" })).toBe(false);
  });

  it("enforces ALLOW_PUBLIC_REGISTRATION default-closed in production except first-org bootstrap", () => {
    expect(isPublicRegistrationAllowed(0, { NODE_ENV: "production" })).toBe(true);
    expect(isPublicRegistrationAllowed(1, { NODE_ENV: "production" })).toBe(false);
    expect(isPublicRegistrationAllowed(5, { NODE_ENV: "production", ALLOW_PUBLIC_REGISTRATION: "true" })).toBe(true);
    expect(isPublicRegistrationAllowed(1, { NODE_ENV: "development", ALLOW_PUBLIC_REGISTRATION: "false" })).toBe(false);
    expect(isPublicRegistrationAllowed(0, { NODE_ENV: "development", ALLOW_PUBLIC_REGISTRATION: "false" })).toBe(true);
  });

  it("defaults REQUIRE_EMAIL_VERIFICATION to true when RESEND_API_KEY is set and false otherwise", () => {
    expect(isEmailVerificationRequired({})).toBe(false);
    expect(isEmailVerificationRequired({ RESEND_API_KEY: "re_123" })).toBe(true);
    expect(isEmailVerificationRequired({ RESEND_API_KEY: "re_123", REQUIRE_EMAIL_VERIFICATION: "false" })).toBe(false);
    expect(isEmailVerificationRequired({ REQUIRE_EMAIL_VERIFICATION: "true" })).toBe(true);
  });

  it("rejects malformed URLs and short production secrets without echoing values", () => {
    expect(() =>
      validateEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@host:5432/firstfix",
        DIRECT_DATABASE_URL: "postgresql://user:pass@host:5432/firstfix",
        NEXT_PUBLIC_APP_URL: "not-a-valid-url",
        NEXTAUTH_SECRET: "short-secret",
      }),
    ).toThrow(/Invalid environment configuration/);

    expect(() =>
      validateEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@host:5432/firstfix",
        DIRECT_DATABASE_URL: "postgresql://user:pass@host:5432/firstfix",
        NEXT_PUBLIC_APP_URL: "https://firstfix.app",
        NEXTAUTH_SECRET: "super-secret-value-less-than-32",
      }),
    ).toThrow(/at least 32 characters/);
  });

  it("skips strict validation during next build phase", () => {
    expect(() =>
      validateEnv({
        NODE_ENV: "production",
        NEXT_PHASE: "phase-production-build",
      }),
    ).not.toThrow();
  });
});
