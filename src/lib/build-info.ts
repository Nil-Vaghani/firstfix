"use strict";

/**
 * Safe non-secret build/commit identifiers for /api/health traceability.
 *
 * Root cause for Preview reporting `version: "unknown"`: the health route
 * read `process.env.npm_package_version`, which npm only sets when running
 * via `npm run ...` locally. Vercel's runtime environment does not provide
 * `npm_package_*` vars, so deployed builds always fell through to
 * "unknown".
 *
 * Fix: prefer the Vercel-provided `VERCEL_GIT_COMMIT_SHA` (a 40-char hex
 * commit SHA, always present on Vercel builds) as a fallback identifier,
 * exposing only the short 7-char prefix. The full SHA is never returned
 * (short prefix is enough to correlate a deployment with `git log`).
 * `npm_package_version` is still honoured locally so `version` keeps its
 * semver value in dev. Nothing here reads secrets.
 */

export interface BuildInfoEnv {
  VERCEL_GIT_COMMIT_SHA?: string;
  npm_package_version?: string;
  [key: string]: string | undefined;
}

export interface BuildInfo {
  /** Safe display value for the health `version` field. Never empty. */
  version: string;
  /** Short 7-char commit prefix when a well-formed SHA is available. */
  commitSha: string | null;
}

/** Short 7-char prefix of a well-formed commit SHA, or null. */
export function getShortCommitSha(env: BuildInfoEnv): string | null {
  const raw = (env.VERCEL_GIT_COMMIT_SHA ?? "").trim();
  if (!raw) return null;
  // Strict hex shape so an unexpected/mistyped value can never leak through.
  if (!/^[0-9a-f]{7,40}$/i.test(raw)) return null;
  return raw.slice(0, 7).toLowerCase();
}

/** Resolve the display version: package version first, then commit short. */
export function getBuildVersion(env: BuildInfoEnv): string {
  const pkg = (env.npm_package_version ?? "").trim();
  if (pkg) return pkg;
  return getShortCommitSha(env) ?? "unknown";
}

export function getBuildInfo(env: BuildInfoEnv = process.env): BuildInfo {
  return {
    version: getBuildVersion(env),
    commitSha: getShortCommitSha(env),
  };
}
