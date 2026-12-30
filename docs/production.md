# 🚀 Production Readiness & Operations Guide

This guide details best practices, operational checklists, backup strategies, and monitoring procedures for running LinkForge in mission-critical production environments.

---

## ✅ Production Checklist

Before launching LinkForge to public audiences, verify each configuration:

- [ ] **Cryptographic Secrets**: `BETTER_AUTH_SECRET` and `AUTH_SECRET` are set to at least 32 cryptographically random bytes generated via `openssl rand -hex 32`.
- [ ] **Public Origin**: `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` match the exact public HTTPS origin (no trailing slash).
- [ ] **ALTCHA Proof-of-Work**: `ALTCHA_HMAC_KEY` is configured to prevent bot registrations and brute-force login attempts.
- [ ] **SSL / TLS Enforcement**: Domain enforces HTTPS (`Strict-Transport-Security` header active).
- [ ] **Docker Self-Hosting**: Image pinned to a release tag (not floating `latest`) in production, `/data/uploads` backed by a persistent volume, DB/storage backups scheduled, and reverse proxy forwards `Host` + `X-Forwarded-*` headers. See [Docker Guide](docker.md).
- [ ] **Database Connection Limits**: If using serverless environments (Vercel, AWS Lambda), verify connection pooling is active (e.g. Neon HTTP driver or Supabase Transaction Pooler on port 6543).
- [ ] **Storage Buckets & CORS**: S3 / B2 / R2 bucket CORS allows PUT and GET requests from your production domain.
- [ ] **Rate Limiting**: Multi-instance deployments have configured Upstash Redis (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) for shared rate-limiting state.
- [ ] **Daily Blog Engine**: Public blog feed loads dynamically and manifest is verified in object storage.

---

## 💾 Database Backup & Recovery

### PostgreSQL / Neon Backup
To perform an automated backup of your PostgreSQL database:

```bash
# Dump the complete LinkForge schema and data:
pg_dump "$DATABASE_URL" --format=custom --no-owner --file=linkforge_backup_$(date +%F).dump

# Restore from backup:
pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" linkforge_backup_2026-09-11.dump
```

### SQLite / Turso Backup
```bash
# Turso point-in-time backup:
turso db dump linkforge > linkforge_backup_$(date +%F).sql
```

---

## 🔍 Health Checks & Monitoring

LinkForge exposes an unauthenticated health check endpoint for uptime monitoring services (e.g. BetterStack, UptimeRobot, Datadog):

* **Endpoint**: `GET /api/health`
* **Response**:
```json
{
  "status": "ok",
  "service": "linkforge",
  "timestamp": "2026-09-11T12:00:00.000Z",
  "uptime": 86400,
  "checks": {
    "db": "ok",
    "schema": "ok",
    "storage": "connected",
    "driver": "local"
  }
}
```
If the database connection fails, the endpoint responds with `HTTP 503 Service Unavailable` (`"status": "degraded"`).

### Docker / Compose Operations

The published image (`ghcr.io/sudhirdevops1/linkforge`) includes a `HEALTHCHECK` that calls `/api/health` every 30 seconds.

```bash
# Pin a release in .env: LINKFORGE_VERSION=0.2.0
docker compose pull app
docker compose --profile postgres up -d
docker compose logs -f app
docker inspect --format '{{json .State.Health}}' $(docker compose ps -q app)

# Backup and restore PostgreSQL (Compose profile)
docker compose --profile postgres exec -T postgres \
  pg_dump -U postgres --no-owner --no-privileges linkforge > linkforge-backup.sql
docker compose --profile postgres exec -T postgres \
  psql -U postgres linkforge < linkforge-backup.sql
```

Media uploaded with `STORAGE_PROVIDER=local` lives in the `/data/uploads` volume; back it up separately (commands in [Docker Guide](docker.md#-data-persistence--backups)). Recreate the app container after `.env` changes so new values load. Full operations guide: [Docker & Self-Hosting](docker.md).
