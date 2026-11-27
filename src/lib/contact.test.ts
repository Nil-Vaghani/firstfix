import { getContactEmail, resetContactWarnState } from "./contact";

describe("getContactEmail helper", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    resetContactWarnState();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("returns null and logs a warning when NEXT_PUBLIC_CONTACT_EMAIL is unset", () => {
    delete process.env.NEXT_PUBLIC_CONTACT_EMAIL;
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    const result = getContactEmail();
    expect(result).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("NEXT_PUBLIC_CONTACT_EMAIL is unset")
    );
    warnSpy.mockRestore();
  });

  it("returns null when NEXT_PUBLIC_CONTACT_EMAIL is empty or whitespace", () => {
    process.env.NEXT_PUBLIC_CONTACT_EMAIL = "   ";
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    const result = getContactEmail();
    expect(result).toBeNull();
    warnSpy.mockRestore();
  });

  it("returns the configured email when NEXT_PUBLIC_CONTACT_EMAIL is set", () => {
    process.env.NEXT_PUBLIC_CONTACT_EMAIL = "team@example.com";
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    const result = getContactEmail();
    expect(result).toBe("team@example.com");
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
