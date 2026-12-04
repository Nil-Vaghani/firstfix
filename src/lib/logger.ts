type LogLevel = "info" | "warn" | "error";

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|token|secret|authorization|cookie|api[-_]?key|credential|signature|database[-_]?url|connection[-_]?string|private[-_]?key/i;

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[Truncated]";
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(process.env.NODE_ENV === "development" && value.stack ? { stack: value.stack } : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY_PATTERN.test(key) ? "[REDACTED]" : redactValue(val, depth + 1);
    }
    return out;
  }
  return value;
}

function writeLog(level: LogLevel, event: string, context?: Record<string, unknown>): void {
  const safeContext = context ? (redactValue(context) as Record<string, unknown>) : undefined;
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(safeContext ?? {}),
  });
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info: (event: string, context?: Record<string, unknown>) => writeLog("info", event, context),
  warn: (event: string, context?: Record<string, unknown>) => writeLog("warn", event, context),
  error: (event: string, context?: Record<string, unknown>) => writeLog("error", event, context),
};
