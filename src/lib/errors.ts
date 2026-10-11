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

/**
 * Specific error types for common scenarios
 */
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

/**
 * Type-safe result wrapper for server actions.
 * Ensures consistent return format: { success: boolean, data?: T, error?: string, message?: string }
 */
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
  // For unexpected errors, return generic message to client
  return {
    success: false,
    error: "INTERNAL_ERROR",
    message: "An unexpected error occurred",
  };
}
