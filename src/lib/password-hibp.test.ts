import { createHash } from "crypto";
import { isHibpCheckEnabled, isPasswordBreached } from "./password";

describe("HIBP k-anonymity breached-password check", () => {
  const originalFlag = process.env.ENABLE_HIBP_CHECK;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.ENABLE_HIBP_CHECK = "true";
  });

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.ENABLE_HIBP_CHECK;
    else process.env.ENABLE_HIBP_CHECK = originalFlag;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("disables HIBP check by default in test env unless ENABLE_HIBP_CHECK=true", () => {
    expect(isHibpCheckEnabled({ NODE_ENV: "test" })).toBe(false);
    expect(isHibpCheckEnabled({ NODE_ENV: "test", ENABLE_HIBP_CHECK: "true" })).toBe(true);
    expect(isHibpCheckEnabled({ NODE_ENV: "production" })).toBe(true);
    expect(isHibpCheckEnabled({ NODE_ENV: "production", ENABLE_HIBP_CHECK: "false" })).toBe(false);
  });

  it("sends only the 5-char SHA-1 prefix and detects a compromised password", async () => {
    const candidate = "P@ssw0rd!2026";
    const sha1 = createHash("sha1").update(candidate).digest("hex").toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `00000000000000000000000000000000000:1\r\n${suffix}:42\r\n`,
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const breached = await isPasswordBreached(candidate);
    expect(breached).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      expect.objectContaining({ headers: { "Add-Padding": "true" } }),
    );
    expect(fetchMock.mock.calls[0][0]).not.toContain(suffix);
  });

  it("returns false for a clean password", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:3\r\n",
    }) as unknown as typeof fetch;

    expect(await isPasswordBreached("Unique!Pass#9988")).toBe(false);
  });

  it("fails open on network timeout or error", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("ETIMEDOUT")) as unknown as typeof fetch;

    expect(await isPasswordBreached("Any!Valid#Pass1")).toBe(false);
  });
});
