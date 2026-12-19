# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Generic S3-compatible storage configuration (`S3_ENDPOINT`, `S3_REGION`, `S3_FORCE_PATH_STYLE`, `S3_PUBLIC_HOST`) with backward-compatible `R2_*` fallback.
- Email verification flow (`/verify-email`, `/api/verify-email`, `/api/verify-email/resend`) gated by `REQUIRE_EMAIL_VERIFICATION`.
- `ALLOW_PUBLIC_REGISTRATION` toggle with automatic first-organization bootstrap.
- `User.tokenVersion` JWT revocation on password reset and account erasure.
- GDPR data export (`GET /api/account/export`), user anonymization (`POST /api/account/delete`), organization deletion (`POST /api/organization/delete`), and configurable retention (`PHOTO_RETENTION_DAYS`, `AUDIT_LOG_RETENTION_DAYS`).
- Multi-stage non-root `Dockerfile`, `docker-compose.yml` (PostgreSQL, MinIO, cron cleanup), and CI `docker-smoke`, `secret-scan`, `dependency-audit`, and `sbom` jobs.

### Changed
- Production environment detection (`isProduction()`) now checks `NODE_ENV === "production" || VERCEL_ENV === "production"`.
- `/api/health` gates `capabilities`, `version`, and `commitSha` behind `CRON_SECRET` / `VERCEL_CRON_SECRET`.
- `SUBCONTRACTOR_MANAGER` scoped to assigned jobs/photos until `User.subcontractorId` is introduced.

## [0.1.0] - 2026-12-01

### Added
- Initial release of FirstFix Contractor Quality Management (`/install`, `/ops`, verification gate, R2 photo uploads, Auth.js v5, Prisma PostgreSQL).
