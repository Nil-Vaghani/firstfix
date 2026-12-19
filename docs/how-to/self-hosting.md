# Self-Hosting Guide

FirstFix runs on any container host using `Dockerfile` and `docker-compose.yml` (PostgreSQL 16, SeaweedFS S3, Mailpit, and an automated cleanup cron sidecar).

## Steps

1. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD`, `NEXTAUTH_SECRET` (`openssl rand -base64 32`), `S3_SECRET_ACCESS_KEY`, `CRON_SECRET` (`openssl rand -hex 32`), `NEXTAUTH_URL`, and `NEXT_PUBLIC_APP_URL`.
2. Start the stack: `docker compose up -d --build`.
3. Apply migrations: `docker compose run --rm --no-deps app npx prisma migrate deploy`.
4. Verify probes:
   - Liveness (in-process): `GET /api/healthz` → `200 {"status":"ok"}`
   - Readiness (PostgreSQL): `GET /api/readyz` → `200 {"status":"ready"}`
5. Open `/register` to bootstrap the first organization.
