import { logger } from "./logger";

export interface MonitoringContext {
  [key: string]: unknown;
}

function normalizeError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  if (typeof error === "string") {
    return new Error(error);
  }

  return new Error("Unknown error occurred");
}

function resolveTrackingUrl(): string | null {
  const raw =
    (typeof window === "undefined" ? process.env.ERROR_TRACKING_URL?.trim() : undefined) ||
    process.env.NEXT_PUBLIC_ERROR_TRACKING_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function reportError(error: unknown, context?: MonitoringContext): void {
  const normalizedError = normalizeError(error);
  const payload = {
    message: normalizedError.message,
    ...(process.env.NODE_ENV === "development" && normalizedError.stack
      ? { stack: normalizedError.stack }
      : {}),
    context,
    timestamp: new Date().toISOString(),
  };

  logger.error("monitoring.report_error", payload);

  const trackingUrl = resolveTrackingUrl();
  if (!trackingUrl) {
    return;
  }

  void fetch(trackingUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(3000),
  }).catch((reportingError) => {
    logger.warn("monitoring.tracking_send_failed", { error: reportingError });
  });
}
