/**
 * Phase 7.5C unit tests — storage outage classification (pure, no R2).
 *
 * `isNotFoundStorageError` is the single decision point that keeps transient
 * storage/network failures (retryable, never FAILED) separate from absent
 * objects and invalid content (definitive). Live R2 behavior is explicitly
 * unverified here — R2 stays disabled per task constraints.
 */
import { isNotFoundStorageError, StorageUnavailableError } from "./storage";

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
