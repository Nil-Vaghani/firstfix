# Release Process

FirstFix follows [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) (`MAJOR.MINOR.PATCH`) and [Conventional Commits](https://www.conventionalcommits.org/).

## Versioning Rules
- **MAJOR (`X.0.0`)**: Breaking API, environment variable, or destructive database migration changes (`feat!:` / `BREAKING CHANGE:`).
- **MINOR (`0.X.0`)**: Backward-compatible new features or additive Prisma migrations (`feat:`).
- **PATCH (`0.0.X`)**: Bug fixes, security patches, and dependency updates (`fix:`, `perf:`, `refactor:`).

## Automated Release Workflow (`release-please`)

Releases are automated via [.github/workflows/release.yml](.github/workflows/release.yml) using `release-please-config.json` and `.release-please-manifest.json`:

1. Merge Conventional Commit PRs into `main`.
2. `release-please` opens/updates a Release PR bumping `package.json`, `.release-please-manifest.json`, and `CHANGELOG.md`.
3. Ensure all CI checks are green (`lint-and-typecheck`, `prisma-validate`, `test`, `build`, `secret-scan`, `dependency-audit`, `docker-smoke`, `e2e-isolated-postgres`, `sbom`, `codeql`, `scorecard`).
4. Merging the Release PR creates the GitHub tag (`vX.Y.Z`) and GitHub Release, then triggers `build-and-attest` to:
   - Build the standalone Next.js bundle,
   - Generate a CycloneDX SBOM (`sbom.cdx.json`),
   - Sign SLSA build provenance via `actions/attest` (OIDC).
5. Operators should run `npx prisma migrate deploy` before starting new containers.
