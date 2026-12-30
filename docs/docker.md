# 🐳 Docker & Self-Hosting Guide (GHCR Releases)

LinkForge ships as a production-ready **Docker image** and as a **multi-profile Docker Compose** stack. Har stable release ke saath fresh image publish hoti hai, so you can self-host without cloning or building the source.

- **Image:** `ghcr.io/sudhirdevops1/linkforge`
- **Base:** `node:26-alpine` (multi-stage, Next.js standalone output)
- **Runtime user:** non-root `linkforge`
- **Port:** `3000`
- **Persistent uploads:** `/data/uploads` (volume)
- **Health probe:** `GET /api/health` (built-in Docker `HEALTHCHECK`)

> Complete env reference: [`.env.example`](../.env.example). Docker quick-start template: [`.env.docker.example`](../.env.docker.example).

---

## 📑 Table of Contents

1. [Published Image & Release Tags](#-published-image--release-tags)
2. [Quick Start — Docker Compose (Recommended)](#-quick-start--docker-compose-recommended)
3. [Quick Start — Plain `docker run`](#-quick-start--plain-docker-run)
4. [Compose Profiles](#-compose-profiles)
5. [Environment Variables & Secrets](#-environment-variables--secrets)
6. [Data Persistence & Backups](#-data-persistence--backups)
7. [Upgrades & Rollbacks](#-upgrades--rollbacks)
8. [Reverse Proxy & HTTPS](#-reverse-proxy--https)
9. [Build Locally & ARM64](#-build-locally--arm64)
10. [Release Automation (Maintainers)](#-release-automation-maintainers)
11. [Troubleshooting](#-troubleshooting)

---

## 🏷️ Published Image & Release Tags

Every LinkForge release publishes `linux/amd64` images to GitHub Container Registry:

| Tag | Example | Meaning |
|---|---|---|
| `latest` | `ghcr.io/sudhirdevops1/linkforge:latest` | Latest stable release (not updated for prereleases) |
| `vX.Y.Z` | `...:v0.2.0` | Exact GitHub release tag |
| `X.Y.Z` | `...:0.2.0` | Same version without the `v` prefix |
| `X.Y` | `...:0.2` | Latest stable patch of that minor line |
| `sha-<short>` | `...:sha-a1b2c3d` | Commit-specific build for that release |

Prereleases (`-alpha`, `-beta`, `-rc`) publish `vX.Y.Z`, `X.Y.Z`, and `sha-*` tags only — they never overwrite `latest`.

**Pulling the image:**

```bash
docker pull ghcr.io/sudhirdevops1/linkforge:latest
# Pin a release in production:
docker pull ghcr.io/sudhirdevops1/linkforge:v0.2.0
```

If the GHCR package is public, no login is required. If it is private (or you get `unauthorized`), log in with a GitHub PAT that has `read:packages`:

```bash
echo "$GHCR_TOKEN" | docker login ghcr.io -u <github-username> --password-stdin
```

> Maintainers: after the first publish, open the package settings and set visibility to **Public** so anyone can `docker pull` without credentials.

---

## 🚀 Quick Start — Docker Compose (Recommended)

The bundled [`docker-compose.yml`](../docker-compose.yml) supports the prebuilt GHCR image, a local PostgreSQL service, MinIO, and MailHog.

```bash
git clone https://github.com/SudhirDevOps1/LinkForge.git
cd LinkForge

# 1. Create a Docker-ready env file
cp .env.docker.example .env

# 2. Edit .env — replace AUTH_SECRET, BETTER_AUTH_SECRET, ALTCHA_HMAC_KEY
#    Generate secrets with: openssl rand -hex 32

# 3. Pull the prebuilt image and start app + PostgreSQL
docker compose pull app
docker compose --profile postgres up -d

# 4. Verify
docker compose ps
curl -fsS http://localhost:3000/api/health
```

Open [http://localhost:3000](http://localhost:3000), sign up, and claim your slug. Database tables are created automatically by LinkForge's auto-migrator on the first request (or first `/api/health` hit).

**What starts:**

- `app` — LinkForge on `http://localhost:3000` (uses `ghcr.io/sudhirdevops1/linkforge:${LINKFORGE_VERSION:-latest}`)
- `postgres` — PostgreSQL 16 on port `5432`, persisted in the `pgdata` volume
- `uploads` volume mounted at `/data/uploads` inside the app container

**Using an external database instead of the Postgres profile:**

Set `DATABASE_URL` in `.env` to a hosted Postgres/Neon/Supabase/Turso URL (reachable from inside the container) and run only the app:

```bash
docker compose pull app
docker compose up -d
```

> `docker compose up` uses the local `build:` context if the image is not present locally. Always run `docker compose pull app` first (or set `pull_policy` in an override) when you want the published GHCR image. Use `docker compose up -d --build` only when you intentionally want to build from source.

---

## 🐳 Quick Start — Plain `docker run`

Use this when you already have a database and object storage reachable from the container.

```bash
cp .env.docker.example .env
# Edit .env:
#   - DATABASE_URL must NOT point to "postgres" (that hostname only exists in Compose)
#   - Use a hosted DB (Neon/Supabase/Turso) or host.docker.internal for a DB on the host
#   - Set NEXT_PUBLIC_APP_URL and BETTER_AUTH_URL to your public URL

docker run -d \
  --name linkforge \
  --restart unless-stopped \
  -p 3000:3000 \
  --env-file .env \
  -v linkforge-uploads:/data/uploads \
  ghcr.io/sudhirdevops1/linkforge:latest
```

Check it:

```bash
docker ps --filter name=linkforge
docker logs -f linkforge
curl -fsS http://localhost:3000/api/health
```

**Database running on the Docker host (Linux):** add `--add-host=host.docker.internal:host-gateway` and set `DATABASE_URL=postgresql://user:pass@host.docker.internal:5432/linkforge`.

**Pin a version or pass one-off env vars:**

```bash
docker run -d --name linkforge -p 3000:3000 \
  --env-file .env \
  -e NEXT_PUBLIC_APP_URL=https://links.example.com \
  -e BETTER_AUTH_URL=https://links.example.com \
  -v linkforge-uploads:/data/uploads \
  ghcr.io/sudhirdevops1/linkforge:v0.2.0
```

---

## 🧩 Compose Profiles

Profiles are additive; select one or more with `--profile`. The `app` service always starts.

| Command | Services started | Use case |
|---|---|---|
| `docker compose up -d` | `app` only | External DB + external S3/Blob storage |
| `docker compose --profile postgres up -d` | `app`, `postgres` | Local PostgreSQL |
| `docker compose --profile minio up -d` | `app`, `minio`, `minio-init` | Self-hosted S3-compatible storage |
| `docker compose --profile mail up -d` | `app`, `mailhog` | Local email testing UI (`http://localhost:8025`) |
| `docker compose --profile full up -d` | `app`, `postgres`, `minio`, `minio-init`, `mailhog` | Complete self-contained stack |

**MinIO profile setup:** update `.env`:

```env
STORAGE_PROVIDER=minio
STORAGE_DRIVER=minio
MINIO_ENDPOINT=http://minio:9000
MINIO_BUCKET_NAME=linkforge
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_PUBLIC_URL=http://localhost:9000/linkforge
```

`minio-init` automatically creates the `linkforge` bucket and sets anonymous download. Change the default MinIO credentials before exposing ports `9000`/`9001` publicly.

**MailHog profile:** starts MailHog for local email testing (SMTP on `1025`, web UI on `http://localhost:8025`). The bundled `deliverMail()` adapter currently logs `MAIL_PROVIDER=console` / `mailhog` / `smtp` messages to server logs (simulated delivery); for real email delivery use `MAIL_PROVIDER=resend` with `RESEND_API_KEY`.

**Pin an image version in Compose:** add to `.env`:

```env
LINKFORGE_VERSION=0.2.0
```

Then `docker compose pull app && docker compose --profile postgres up -d`.

---

## ⚙️ Environment Variables & Secrets

Minimum values for a self-hosted Docker deployment:

| Variable | Example | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | `https://links.example.com` | Public origin; must match the browser URL (used for CORS/origin checks and links) |
| `BETTER_AUTH_URL` | `https://links.example.com` | Auth base URL; falls back to `NEXT_PUBLIC_APP_URL` |
| `AUTH_SECRET` | 64 hex chars | Session signing + privacy hashing — **must change** |
| `BETTER_AUTH_SECRET` | 64 hex chars | Better Auth secret; falls back to `AUTH_SECRET` |
| `ALTCHA_HMAC_KEY` | 64 hex chars | PoW anti-bot signing key (optional fallback to `AUTH_SECRET`) |
| `DB_ENCRYPTION_KEY` | 64 hex chars | AES-256-GCM encryption for sensitive fields (optional, falls back to `AUTH_SECRET`) |
| `DATABASE_PROVIDER` | `postgres` / `neon` / `supabase` / `turso` / `d1` | Default for Docker Compose: `postgres` |
| `DATABASE_URL` | `postgresql://postgres:postgres@postgres:5432/linkforge` | Inside Compose use service hostname `postgres`; for external DB use its URL |
| `STORAGE_PROVIDER` | `local` / `b2` / `r2` / `s3` / `minio` / `vercel-blob` | Docker Compose default: `local` |
| `UPLOAD_DIR` | `/data/uploads` | Already set by the image; mount a volume here |
| `MAIL_PROVIDER` | `console` / `smtp` / `mailhog` / `resend` | `console` logs mail; configure SMTP/Resend for real delivery |

Generate strong secrets:

```bash
openssl rand -hex 32
# or
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Storage-provider credentials (`B2_*`, `R2_*`, `AWS_*`, `MINIO_*`), OAuth keys, Upstash Redis (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`), and every other variable are documented in [`.env.example`](../.env.example) and [`docs/storage.md`](storage.md).

> **Important:** `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` should match your public origin exactly (`https://...`, no trailing slash). A mismatch causes `403 Origin header missing` on login/signup mutations.
>
> **Build-time vs runtime:** the prebuilt GHCR image is compiled without your env vars. Server-side values (`NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL`, `MAX_UPLOAD_MB`, database/storage credentials) are read at container runtime; in the browser, the auth client falls back to `window.location.origin`, so changing `NEXT_PUBLIC_APP_URL` at runtime still works for logins. Other `NEXT_PUBLIC_*` values that Next.js inlines at build time (for example `NEXT_PUBLIC_MAX_UPLOAD_MB`, default `50`) keep their build-time default — build locally with env set if you need to change them.

---

## 💾 Data Persistence & Backups

Compose creates named volumes `pgdata`, `miniodata`, and `uploads` (prefixed with the Compose project name). In plain `docker run` use a named volume such as `linkforge-uploads` mounted at `/data/uploads`.

> Prefer a **named volume** for `/data/uploads`. If you bind-mount a host directory instead, make sure the directory is writable by the container's non-root `linkforge` user.

### PostgreSQL backup & restore (Compose)

```bash
# Backup
docker compose --profile postgres exec -T postgres \
  pg_dump -U postgres --no-owner --no-privileges linkforge > linkforge-backup.sql

# Restore into a fresh database
docker compose --profile postgres exec -T postgres \
  psql -U postgres linkforge < linkforge-backup.sql
```

### Uploads volume backup (local storage)

```bash
# Find the actual volume name
docker volume ls | grep uploads

# Backup (replace VOLUME_NAME with the one above)
docker run --rm \
  -v VOLUME_NAME:/data:ro \
  -v "$PWD":/backup \
  alpine tar czf /backup/linkforge-uploads.tar.gz -C /data .

# Restore
docker run --rm \
  -v VOLUME_NAME:/data \
  -v "$PWD":/backup \
  alpine tar xzf /backup/linkforge-uploads.tar.gz -C /data
```

If you use Backblaze B2, R2, S3, or MinIO, media/blog files live in the bucket — back up the bucket with its provider tools instead of a local volume. Database backups are still required.

---

## ⬆️ Upgrades & Rollbacks

```bash
# 1. Back up the database first (see above)
# 2. Pull the new release and recreate the app container
docker compose pull app
docker compose --profile postgres up -d

# 3. Watch startup and health
docker compose logs -f app
curl -fsS http://localhost:3000/api/health
```

- **Pin versions in production** with `LINKFORGE_VERSION=0.2.0` in `.env` instead of tracking `latest`.
- LinkForge runs non-destructive auto-migrations (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`) on startup/first request, so minor upgrades typically need no manual migration step.
- **Rollback:** set `LINKFORGE_VERSION` to the previous version, run `docker compose pull app && docker compose --profile postgres up -d`, and restore the database backup if the newer release already modified data.
- For an **external database**, you can also push the schema from a host checkout with `pnpm db:push` (Postgres) / `pnpm db:push:turso` (Turso) / `pnpm db:push:d1` (D1).

---

## 🔒 Reverse Proxy & HTTPS

Run LinkForge behind Caddy, Nginx, Traefik, or your cloud load balancer. In production, expose port `3000` only on localhost (for example `127.0.0.1:3000:3000` in a Compose override) or keep it behind a firewall.

Set in `.env`:

```env
NEXT_PUBLIC_APP_URL=https://links.example.com
BETTER_AUTH_URL=https://links.example.com
```

**Caddy (automatic HTTPS):**

```caddy
links.example.com {
  encode gzip
  reverse_proxy 127.0.0.1:3000
}
```

**Nginx:**

```nginx
server {
  listen 80;
  server_name links.example.com;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    client_max_body_size 100m;
  }
}
```

After changing `.env`, recreate the container so new values are loaded:

```bash
docker compose --profile postgres up -d
```

HTTPS is required for passkeys/WebAuthn and `Secure` auth cookies. If you front LinkForge with a custom domain, `APP_DOMAIN` can optionally hold the root domain (e.g. `linkforge.app`) for subdomain/custom-domain routing.

---

## 🛠️ Build Locally & ARM64

Build the same image from source without GHCR:

```bash
# Standalone image
docker build -t linkforge:local .
docker run -d --name linkforge -p 3000:3000 --env-file .env \
  -v linkforge-uploads:/data/uploads linkforge:local

# Or via Compose (builds locally instead of pulling GHCR)
docker compose --profile postgres up -d --build
```

Published release images target **`linux/amd64`** only. On Apple Silicon or ARM servers:

```bash
# Option A: build a native arm64 image locally
docker buildx build --platform linux/arm64 -t linkforge:local --load .

# Option B: run the amd64 image via emulation (slower)
docker run --platform linux/amd64 ...
```

---

## 🤖 Release Automation (Maintainers)

Docker publishing is wired into the existing release pipeline:

1. Merge the Release Please PR on `main` — it creates the GitHub release and `vX.Y.Z` tag.
2. Release Please workflow (`release-please.yml`) explicitly dispatches **Build & Release Artifacts** (`build.yml`) on the tag ref (GITHUB_TOKEN-created tags do not trigger `push` workflows by themselves).
3. `build.yml` runs two jobs on the tag:
   - `build-web`: builds the standalone bundle, generates checksums, attaches artifacts to the GitHub release.
   - `docker`: builds the multi-stage image and pushes to `ghcr.io/sudhirdevops1/linkforge` with `vX.Y.Z`, `X.Y.Z`, `X.Y` (stable only), `sha-<short>`, and `latest` (stable only) tags.
4. Manual rebuild/re-publish of an existing tag:

```bash
gh workflow run build.yml --ref v0.2.0
```

Workflow files involved:

- [`.github/workflows/release-please.yml`](../.github/workflows/release-please.yml) — release creation + workflow dispatch (`actions: write`)
- [`.github/workflows/build.yml`](../.github/workflows/build.yml) — standalone bundle + GHCR publish (`packages: write`)
- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) — PR/main Docker build check (no push)

### First-time GHCR package visibility

The first publish creates a package named `linkforge` under the repository owner. If it is private, go to **GitHub → your profile/org → Packages → linkforge → Package settings** and change visibility to **Public**, or keep it private and document `docker login ghcr.io`.

---

## 🩹 Troubleshooting

### `docker compose` says `.env` not found

```bash
cp .env.docker.example .env
# edit secrets
```

`docker-compose.yml` loads `env_file: .env`; the file must exist before `up`.

### Container is `unhealthy` or `/api/health` returns 503

- **Cause:** the app cannot reach the database or storage.
- **Fix:** check logs and the database host:
  ```bash
  docker compose logs --tail=100 app
  docker inspect --format '{{json .State.Health}}' $(docker compose ps -q app)
  ```
  Inside Compose, the database hostname is `postgres` (not `localhost` or `127.0.0.1`). With external DB, ensure SSL/network/firewall allows the container. For a host DB on Linux add `--add-host=host.docker.internal:host-gateway` and use `host.docker.internal`.

### `exec format error` or `no matching manifest for linux/arm64`

- **Cause:** published images are `linux/amd64` only.
- **Fix:** build locally on ARM (see [Build Locally & ARM64](#-build-locally--arm64)) or run with `--platform linux/amd64` (QEMU emulation).

### `unauthorized` / `denied` pulling `ghcr.io/sudhirdevops1/linkforge`

- **Cause:** package is private or the token lacks `read:packages`.
- **Fix:** make the package public, or:
  ```bash
  echo "$GHCR_TOKEN" | docker login ghcr.io -u <github-username> --password-stdin
  ```

### Login fails with `403 Origin header missing`

- **Cause:** `NEXT_PUBLIC_APP_URL` / `BETTER_AUTH_URL` do not match the URL in the browser (common behind a proxy or custom domain).
- **Fix:** set both to `https://your-domain.com` (no trailing slash), recreate the container with `docker compose up -d`, and hard-refresh the browser.

### Uploads fail with permission errors

- **Cause:** bind-mounted `./uploads` is not writable by the non-root `linkforge` user.
- **Fix:** use a named volume (`uploads:/data/uploads`) or `chown` the host directory to the container user. Confirm `UPLOAD_DIR=/data/uploads`.

### `relation "profiles" does not exist` on a fresh database

- **Cause:** schema has not been initialized yet.
- **Fix:** hit `http://localhost:3000/api/health` (or any page) to trigger `autoMigrate()`. For external DBs, run `pnpm db:push` from a host checkout.

### Port 3000 already in use

- **Fix:** change the host mapping, e.g. `-p 3001:3000`, or edit the Compose port mapping. Keep `NEXT_PUBLIC_APP_URL`/`BETTER_AUTH_URL` pointing at the public URL your proxy serves.

---

## 🔗 Related Docs

- [Multi-Cloud Deployment Guide](deployment.md)
- [Production Readiness & Operations](production.md)
- [Database Architecture](database.md)
- [Storage Providers](storage.md)
- [Troubleshooting Guide](troubleshooting.md)
- [`.env.docker.example`](../.env.docker.example)
