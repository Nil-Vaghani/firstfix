import { reportError } from "./monitoring";

describe("reportError", () => {
  const originalTrackingUrl = process.env.NEXT_PUBLIC_ERROR_TRACKING_URL;

  afterEach(() => {
    if (originalTrackingUrl === undefined) {
      delete process.env.NEXT_PUBLIC_ERROR_TRACKING_URL;
    } else {
      process.env.NEXT_PUBLIC_ERROR_TRACKING_URL = originalTrackingUrl;
    }
    jest.restoreAllMocks();
  });

  it("logs the error payload to the console", () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);

    reportError("boom", { action: "submitJob" });

    expect(consoleSpy).toHaveBeenCalled();
  });

  it("posts to the configured tracking endpoint when present", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true } as Response);
    process.env.NEXT_PUBLIC_ERROR_TRACKING_URL = "https://example.com/monitor";

    reportError(new Error("network issue"), { action: "verifyJob" });

    await Promise.resolve();

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://example.com/monitor",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("skips non-http(s) or malformed tracking URLs without throwing", () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true } as Response);
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    process.env.NEXT_PUBLIC_ERROR_TRACKING_URL = "not-a-valid-url";

    expect(() => reportError(new Error("test"))).not.toThrow();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
