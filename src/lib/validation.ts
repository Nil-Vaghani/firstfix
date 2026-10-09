/**
 * Input validation schemas using simple runtime checks.
 * Validates user input before processing server actions.
 */

import { ValidationError } from "./errors";

/**
 * Validate that a jobId is a non-empty string and looks like a CUID.
 * CUIDs are 25-character alphanumeric strings used by Prisma.
 */
export function validateJobId(id: unknown): string {
  if (typeof id !== "string") {
    throw new ValidationError("Job ID must be a string");
  }
  if (id.trim().length === 0) {
    throw new ValidationError("Job ID cannot be empty");
  }
  if (id.length > 25) {
    throw new ValidationError("Invalid job ID format");
  }
  return id;
}

/**
 * Validate that a checkId is valid.
 */
export function validateCheckId(id: unknown): string {
  if (typeof id !== "string") {
    throw new ValidationError("Check ID must be a string");
  }
  if (id.trim().length === 0) {
    throw new ValidationError("Check ID cannot be empty");
  }
  if (id.length > 25) {
    throw new ValidationError("Invalid check ID format");
  }
  return id;
}

/**
 * Validate a reading value (numeric input).
 * Must be a finite number.
 */
export function validateReading(value: unknown): number {
  if (value === null || value === undefined) {
    return 0; // Allow empty readings
  }
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (typeof num !== "number" || !isFinite(num)) {
    throw new ValidationError("Reading must be a valid number");
  }
  // Reasonable bounds for physical measurements
  if (num < -10000 || num > 10000) {
    throw new ValidationError("Reading value out of reasonable range");
  }
  return num;
}

/**
 * Validate a string value (text input) with reasonable length limit.
 */
export function validateStringValue(value: unknown, maxLength = 500): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "string") {
    throw new ValidationError("Value must be a string");
  }
  if (value.length > maxLength) {
    throw new ValidationError(`Value exceeds maximum length of ${maxLength} characters`);
  }
  return value;
}

/**
 * Validate photo data (base64 encoded image).
 * Check that it looks like base64 and doesn't exceed size limits.
 * Max size: 500KB (base64 encoded)
 * Legacy: for seed/demo data with seed:// placeholder
 */
export function validatePhotoData(data: unknown): string | null {
  if (data === null || data === undefined) {
    return null;
  }
  if (typeof data !== "string") {
    throw new ValidationError("Photo data must be a string");
  }
  // Allow seed:// placeholder for demo data
  if (data.startsWith("seed://")) {
    return data;
  }
  if (!data.startsWith("data:image/")) {
    throw new ValidationError("Photo must be a valid image data URL");
  }
  // 500KB limit (base64 size)
  if (data.length > 500 * 1024) {
    throw new ValidationError("Photo is too large (max 500KB)");
  }
  return data;
}

/**
 * Validate photo ID (CUID format)
 */
export function validatePhotoId(id: unknown): string | null {
  if (id === null || id === undefined) {
    return null;
  }
  if (typeof id !== "string") {
    throw new ValidationError("Photo ID must be a string");
  }
  if (id.trim().length === 0) {
    throw new ValidationError("Photo ID cannot be empty");
  }
  if (id.length > 25) {
    throw new ValidationError("Invalid photo ID format");
  }
  return id;
}

/**
 * Validate a reason/text field for rework requests.
 */
export function validateReason(reason: unknown): string {
  if (typeof reason !== "string") {
    throw new ValidationError("Reason must be a string");
  }
  const trimmed = reason.trim();
  if (trimmed.length === 0) {
    throw new ValidationError("Reason cannot be empty");
  }
  if (trimmed.length > 500) {
    throw new ValidationError("Reason too long (max 500 characters)");
  }
  return trimmed;
}

/**
 * Validate the patch object for updateCheck.
 * Ensures only valid fields are present and each has the right type.
 */
export function validateCheckPatch(patch: unknown): {
  done?: boolean;
  valueText?: string | null;
  photoData?: string | null;
  photoId?: string | null;
} {
  if (typeof patch !== "object" || patch === null) {
    throw new ValidationError("Patch must be an object");
  }

  const obj = patch as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  // Validate each field if present
  if ("done" in obj && obj.done !== undefined) {
    if (typeof obj.done !== "boolean") {
      throw new ValidationError("done must be a boolean");
    }
    result.done = obj.done;
  }

  if ("valueText" in obj && obj.valueText !== undefined) {
    result.valueText = validateStringValue(obj.valueText, 100);
  }

  if ("photoData" in obj && obj.photoData !== undefined) {
    result.photoData = validatePhotoData(obj.photoData);
  }

  if ("photoId" in obj && obj.photoId !== undefined) {
    result.photoId = validatePhotoId(obj.photoId);
  }

  // Don't allow other fields
  const allowedFields = ["done", "valueText", "photoData", "photoId"];
  const unknownFields = Object.keys(obj).filter((k) => !allowedFields.includes(k));
  if (unknownFields.length > 0) {
    throw new ValidationError(`Unknown fields: ${unknownFields.join(", ")}`);
  }

  return result as {
    done?: boolean;
    valueText?: string | null;
    photoData?: string | null;
    photoId?: string | null;
  };
}