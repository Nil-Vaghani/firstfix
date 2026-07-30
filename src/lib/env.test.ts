import { validateEnv } from "./env";

describe("validateEnv", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it("throws when the database URL is missing", () => {
    delete process.env.DATABASE_URL;

    expect(() => validateEnv()).toThrow("Missing required environment variables: DATABASE_URL");
  });

  it("does not throw when the database URL is present", () => {
    process.env.DATABASE_URL = "file:./dev.db";

    expect(() => validateEnv()).not.toThrow();
  });
});
