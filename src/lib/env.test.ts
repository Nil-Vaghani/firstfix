import { validateEnv } from "./env";

describe("validateEnv", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalNextAuthSecret = process.env.NEXTAUTH_SECRET;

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
    process.env.DATABASE_URL = "file:./dev.db";
    process.env.NEXTAUTH_SECRET = "test-secret-key-at-least-32-chars";

    expect(() => validateEnv()).not.toThrow();
  });
});
