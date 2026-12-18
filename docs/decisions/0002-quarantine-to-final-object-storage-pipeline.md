# 0002 — Quarantine-to-Final Object Storage Pipeline

- **Status:** Accepted
- **Date:** 2026-12-18

## Context
Direct-to-storage presigned uploads avoid proxying large photos through Next.js serverless functions, but trusting client-supplied `Content-Type` or object keys risks MIME spoofing and replay attacks.

## Decision
Upload to a server-generated `/temp/` quarantine key (`POST /api/photos/upload-authorize`), then verify magic bytes and file size on `POST /api/photos/confirm` before copying to an immutable final key (`{orgId}/{jobId}/{checkId}/{photoId}.{ext}`) and deleting the temp object. Orphaned `/temp/` objects are reconciled by `/api/internal/cleanup`.

## Consequences
- Zero photo bytes pass through the Next.js server during upload.
- Clients never receive or control storage object keys; view URLs are minted per-request via `GET /api/photos/view`.
