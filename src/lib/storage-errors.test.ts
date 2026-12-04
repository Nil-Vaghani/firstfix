/**
 * Phase 7.5C unit tests — storage outage classification (pure, no R2).
 *
 * `isNotFoundStorageError` is the single decision point that keeps transient
 * storage/network failures (retryable, never FAILED) separate from absent
 * objects and invalid content (definitive). Live R2 behavior is explicitly
 * unverified here — R2 stays disabled per task constraints.
 */
import {
  isNotFoundStorageError,
  StorageUnavailableError,
  validateFileUpload,
  generateTempObjectKey,
  buildFinalObjectKey,
} from "./storage";

describe("isNotFoundStorageError", () => {
  it("recognizes SDK not-found shapes", () => {
    expect(isNotFoundStorageError({ name: "NotFound" })).toBe(true);
    expect(isNotFoundStorageError({ name: "NoSuchKey" })).toBe(true);
    expect(isNotFoundStorageError({ Code: "NoSuchKey" })).toBe(true);
    expect(isNotFoundStorageError({ $metadata: { httpStatusCode: 404 } })).toBe(true);
  });

  it("does not mistake outages or config errors for missing objects", () => {
    expect(isNotFoundStorageError(new StorageUnavailableError())).toBe(false);
    expect(isNotFoundStorageError({ name: "TimeoutError" })).toBe(false);
    expect(isNotFoundStorageError({ $metadata: { httpStatusCode: 503 } })).toBe(false);
    expect(isNotFoundStorageError(null)).toBe(false);
    expect(isNotFoundStorageError(undefined)).toBe(false);
    expect(isNotFoundStorageError("NoSuchKey")).toBe(false);
  });

  it("names the outage error distinctly", () => {
    expect(new StorageUnavailableError().name).toBe("StorageUnavailableError");
  });
});

describe("validateFileUpload & object key hardening", () => {
  it("rejects non-positive, fractional, NaN, and oversized sizes", () => {
    expect(validateFileUpload({ type: "image/jpeg", size: 0 }).valid).toBe(false);
    expect(validateFileUpload({ type: "image/jpeg", size: -10 }).valid).toBe(false);
    expect(validateFileUpload({ type: "image/jpeg", size: 12.5 }).valid).toBe(false);
    expect(validateFileUpload({ type: "image/jpeg", size: Number.NaN }).valid).toBe(false);
    expect(validateFileUpload({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 }).valid).toBe(false);
    expect(validateFileUpload({ type: "image/png", size: 1024 }).valid).toBe(true);
  });

  it("derives safe image extensions and blocks arbitrary extensions", () => {
    const tempKey = generateTempObjectKey("org1", "job1", "chk1", "payload.svg", "image/png");
    expect(tempKey).toMatch(/^org1\/job1\/chk1\/temp\/[0-9a-f-]+\.png$/);

    const finalKey = buildFinalObjectKey("org1", "job1", "chk1", "photo1", "payload.html", "image/webp");
    expect(finalKey).toBe("org1/job1/chk1/photo1.webp");

    const fallbackKey = buildFinalObjectKey("org1", "job1", "chk1", "photo1", "evil.exe");
    expect(fallbackKey).toBe("org1/job1/chk1/photo1.jpg");
  });
});
