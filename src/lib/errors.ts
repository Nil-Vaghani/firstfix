import { NextResponse } from "next/server";

/**
 * Custom application error class for consistent error handling.
 * Includes HTTP status codes and error codes for client-side display.
 */
export class AppError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number = 500,
  ) {
    super(message);
    this.name = "AppError";
  }

  toJSON() {
    return {
      success: false,
      error: this.code,
      message: this.message,
    };
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super("VALIDATION_ERROR", message, 400);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super("NOT_FOUND", `${resource} not found`, 404);
    this.name = "NotFoundError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "Unauthorized") {
    super("UNAUTHORIZED", message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "Forbidden") {
    super("FORBIDDEN", message, 403);
    this.name = "ForbiddenError";
  }
}

export class InvalidStateError extends AppError {
  constructor(message: string) {
    super("INVALID_STATE", message, 422);
    this.name = "InvalidStateError";
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = "Too many requests, please retry shortly") {
    super("RATE_LIMITED", message, 429);
    this.name = "RateLimitError";
  }
}

export type ActionResult<T = null> =
  | { success: true; data: T }
  | { success: false; error: string; message: string };

export function successResult<T>(data: T): ActionResult<T> {
  return { success: true, data };
}

export function errorResult<T = never>(error: AppError | Error): ActionResult<T> {
  if (error instanceof AppError) {
    return {
      success: false,
      error: error.code,
      message: error.message,
    };
  }
  return {
    success: false,
    error: "INTERNAL_ERROR",
    message: "An unexpected error occurred",
  };
}

export interface ProblemFieldError {
  field?: string;
  message: string;
}

export interface ProblemResponseOptions {
  status: number;
  detail: string;
  title?: string;
  type?: string;
  instance?: string;
  errors?: ProblemFieldError[];
  headers?: Record<string, string>;
  extensions?: Record<string, unknown>;
}

const DEFAULT_STATUS_TITLES: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  422: "Unprocessable Content",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
};

/**
 * RFC 9457 Problem Details response (`application/problem+json`).
 * Preserves `error` and `message` transition extension fields so existing
 * clients and tests reading `.error` or `.message` remain compatible.
 */
export function problemResponse(options: ProblemResponseOptions): NextResponse {
  const {
    status,
    detail,
    title = DEFAULT_STATUS_TITLES[status] ?? "Error",
    type = "about:blank",
    instance,
    errors,
    headers,
    extensions,
  } = options;

  const body: Record<string, unknown> = {
    type,
    title,
    status,
    detail,
    ...(instance ? { instance } : {}),
    ...(errors && errors.length > 0 ? { errors } : {}),
    // Transition extension fields for backward compatibility with existing callers
    error: detail,
    message: detail,
    ...(extensions ?? {}),
  };

  return new NextResponse(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/problem+json; charset=utf-8",
      ...(headers ?? {}),
    },
  });
}
