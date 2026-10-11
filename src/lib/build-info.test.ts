/**
 * Regression tests for the health version "unknown" fix (Phase 7.12).
 *
 * `process.env.npm_package_version` is only set for local `npm run ...`
 * invocations, so Vercel deployments always reported "unknown". The fix
 * falls back to the Vercel-provided `VERCEL_GIT_COMMIT_SHA`, exposing only
 * the short 7-char prefix (never the full SHA, never secrets).
 *
 * Pure unit tests — no database, no environment mutation beyond the passed
 * input object.
 */
import { getBuildInfo, getBuildVersion, getShortCommitSha } from "./build-info";

const FULL_SHA = "844e7f8a1b2c3d4e5f60718293a4b5c6d7e8f90";

describe("getShortCommitSha", () => {
  it("returns the 7-char prefix of a full Vercel commit SHA", () => {
    expect(getShortCommitSha({ VERCEL_GIT_COMMIT_SHA: FULL_SHA })).toBe(
      FULL_SHA.slice(0, 7).toLowerCase(),
    );
  });

  it("accepts an already-short SHA and lowercases it", () => {
    expect(getShortCommitSha({ VERCEL_GIT_COMMIT_SHA: "844E7F8" })).toBe("844e7f8");
  });

  it("rejects missing, empty, and malformed values without leaking them", () => {
    for (const env of [{}, { VERCEL_GIT_COMMIT_SHA: "" }, { VERCEL_GIT_COMMIT_SHA: "   " }]) {
      expect(getShortCommitSha(env)).toBeNull();
    }
    // Non-hex / secret-like values must never pass through.
    expect(getShortCommitSha({ VERCEL_GIT_COMMIT_SHA: "not-a-sha!!" })).toBeNull();
    expect(getShortCommitSha({ VERCEL_GIT_COMMIT_SHA: "sk-live-secret-token-value" })).toBeNull();
  });
});

describe("getBuildVersion", () => {
  it("prefers the package version locally", () => {
    expect(getBuildVersion({ npm_package_version: "0.1.0" })).toBe("0.1.0");
  });

  it("falls back to the commit short SHA on Vercel (no npm_package_version)", () => {
    expect(getBuildVersion({ VERCEL_GIT_COMMIT_SHA: FULL_SHA })).toBe(
      FULL_SHA.slice(0, 7).toLowerCase(),
    );
  });

  it("keeps the package version when both are present (commit stays separate)", () => {
    expect(
      getBuildVersion({ npm_package_version: "0.1.0", VERCEL_GIT_COMMIT_SHA: FULL_SHA }),
    ).toBe("0.1.0");
  });

  it("reports unknown only when neither identifier is available", () => {
    expect(getBuildVersion({})).toBe("unknown");
  });
});

describe("getBuildInfo", () => {
  it("exposes version + short commit on Vercel without the full SHA", () => {
    const info = getBuildInfo({ VERCEL_GIT_COMMIT_SHA: FULL_SHA });
    expect(info.version).toBe(FULL_SHA.slice(0, 7).toLowerCase());
    expect(info.commitSha).toBe(FULL_SHA.slice(0, 7).toLowerCase());
    expect(JSON.stringify(info)).not.toContain(FULL_SHA);
  });

  it("exposes the package version locally with no commit", () => {
    expect(getBuildInfo({ npm_package_version: "0.1.0" })).toEqual({
      version: "0.1.0",
      commitSha: null,
    });
  });
});
