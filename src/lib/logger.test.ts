import { logger } from "./logger";

describe("structured logger", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("emits single-line JSON with timestamp, level, and event", () => {
    const infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});

    logger.info("job.submitted", { jobId: "job-1" });

    expect(infoSpy).toHaveBeenCalledTimes(1);
    const raw = infoSpy.mock.calls[0][0] as string;
    expect(raw).not.toContain("\n");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed.level).toBe("info");
    expect(parsed.event).toBe("job.submitted");
    expect(parsed.jobId).toBe("job-1");
    expect(typeof parsed.timestamp).toBe("string");
  });

  it("redacts sensitive keys recursively", () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    logger.error("auth.failure", {
      password: "Password123!",
      token: "tok-abc",
      secret: "sec-xyz",
      authorization: "Bearer secret-val",
      nested: {
        apiKey: "re_123",
        safeField: "ok",
      },
    });

    const parsed = JSON.parse(errorSpy.mock.calls[0][0] as string) as {
      password: string;
      token: string;
      secret: string;
      authorization: string;
      nested: { apiKey: string; safeField: string };
    };
    expect(parsed.password).toBe("[REDACTED]");
    expect(parsed.token).toBe("[REDACTED]");
    expect(parsed.secret).toBe("[REDACTED]");
    expect(parsed.authorization).toBe("[REDACTED]");
    expect(parsed.nested.apiKey).toBe("[REDACTED]");
    expect(parsed.nested.safeField).toBe("ok");
  });
});
