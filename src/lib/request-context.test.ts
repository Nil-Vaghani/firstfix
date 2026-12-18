import { trace } from "@opentelemetry/api";
import { logger } from "./logger";
import { runWithRequestContext } from "./request-context";

describe("request-context & logger correlation", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("attaches request_id from AsyncLocalStorage to structured JSON logs", () => {
    const infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});

    runWithRequestContext({ requestId: "req-xyz-123" }, () => {
      logger.info("test.correlated_event", { action: "submit" });
    });

    expect(infoSpy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(infoSpy.mock.calls[0][0] as string) as Record<string, unknown>;
    expect(parsed.request_id).toBe("req-xyz-123");
    expect(parsed.event).toBe("test.correlated_event");
  });

  it("attaches trace_id and span_id when an active OTel span is present", () => {
    const infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});
    jest.spyOn(trace, "getActiveSpan").mockReturnValue({
      spanContext: () => ({
        traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
        spanId: "00f067aa0ba902b7",
        traceFlags: 1,
      }),
    } as never);

    logger.info("test.otel_event");

    const parsed = JSON.parse(infoSpy.mock.calls[0][0] as string) as Record<string, unknown>;
    expect(parsed.trace_id).toBe("4bf92f3577b34da6a3ce929d0e0e4736");
    expect(parsed.span_id).toBe("00f067aa0ba902b7");
  });

  it("suppresses debug logs in production", () => {
    const infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});
    const originalEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    try {
      logger.debug("test.debug_event");
      expect(infoSpy).not.toHaveBeenCalled();
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
    }
  });
});
