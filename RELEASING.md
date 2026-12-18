# Release Process

FirstFix follows [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) (`MAJOR.MINOR.PATCH`).

## Versioning Rules
- **MAJOR (`X.0.0`)**: Breaking API, environment variable, or destructive database migration changes.
- **MINOR (`0.X.0`)**: Backward-compatible new features or additive Prisma migrations.
- **PATCH (`0.0.X`)**: Bug fixes, security patches, and dependency updates with no breaking changes.

## Release Checklist
1. Ensure all CI checks are green on `main` (`lint-and-typecheck`, `prisma-validate`, `test`, `build`, `secret-scan`, `dependency-audit`, `docker-smoke`, `e2e-isolated-postgres`, `sbom`).
2. Update `CHANGELOG.md`: move `[Unreleased]` items under `[X.Y.Z] - YYYY-MM-DD`.
3. Bump `"version"` in `package.json` and `package-lock.json` (`npm version <major|minor|patch> --no-git-tag-version`).
4. Commit the release prep (`chore(release): vX.Y.Z`), create an annotated tag (`git tag -a vX.Y.Z -m "vX.Y.Z"`), and push (`git push origin main --tags`).
5. Create a GitHub Release from tag `vX.Y.Z`, attach the CI SBOM artifact (`sbom.spdx.json`), and include upgrade/migration notes (`npx prisma migrate deploy` before starting new containers).
