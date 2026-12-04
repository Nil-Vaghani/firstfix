import { getSystemCapabilities } from "./capabilities";

describe("getSystemCapabilities", () => {
  it("reports all capabilities disabled when env is empty", () => {
    expect(getSystemCapabilities({})).toEqual({
      storageConfigured: false,
      emailConfigured: false,
      contactConfigured: false,
      cronConfigured: false,
      demoMode: false,
    });
  });

  it("requires all four R2 variables for storageConfigured", () => {
    expect(
      getSystemCapabilities({
        R2_ACCOUNT_ID: "acc",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "sec",
      }).storageConfigured,
    ).toBe(false);

    expect(
      getSystemCapabilities({
        R2_ACCOUNT_ID: "acc",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "sec",
        R2_BUCKET_NAME: "bucket",
      }).storageConfigured,
    ).toBe(true);
  });

  it("detects email, contact, cron, and demo flags cleanly", () => {
    expect(
      getSystemCapabilities({
        RESEND_API_KEY: "re_123",
        NEXT_PUBLIC_CONTACT_EMAIL: "pilot@example.com",
        CRON_SECRET: "secret",
        NEXT_PUBLIC_DEMO_MODE: "true",
      }),
    ).toEqual({
      storageConfigured: false,
      emailConfigured: true,
      contactConfigured: true,
      cronConfigured: true,
      demoMode: true,
    });

    expect(
      getSystemCapabilities({
        VERCEL_ENV: "production",
        DEMO_MODE: "true",
        NEXT_PUBLIC_DEMO_MODE: "true",
      }).demoMode,
    ).toBe(false);
  });
});
