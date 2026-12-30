<div align="center">

<img src="public/github-banner.svg" alt="LinkForge — Open-Source Link-in-Bio, Creator Storefront & Blog Platform" width="100%" />

<br/><br/>

<img src="https://img.shields.io/badge/Next.js-16.4_Turbopack-black?style=for-the-badge&logo=next.js" alt="Next.js">
<img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/TailwindCSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
<img src="https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?style=for-the-badge&logo=drizzle" alt="Drizzle ORM">
<img src="https://img.shields.io/badge/Better_Auth-1.7-9333EA?style=for-the-badge" alt="Better Auth">
<img src="https://img.shields.io/badge/WebAuthn-Passkeys-0070F3?style=for-the-badge&logo=webauthn" alt="WebAuthn Passkeys">
<img src="https://img.shields.io/badge/ALTCHA-Proof_of_Work-10B981?style=for-the-badge" alt="ALTCHA PoW">
<img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="MIT License">
<a href="https://github.com/SudhirDevOps1/LinkForge/pkgs/container/linkforge"><img src="https://img.shields.io/badge/GHCR-ghcr.io%2Fsudhirdevops1%2Flinkforge-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker Image on GHCR"></a>

<br/><br/>

# ⚡ LinkForge

### **Open-Source Link-in-Bio, Creator Storefront & Blog Platform**

One link. Every platform. Zero vendor lock-in.  
Runs on any supported database · any supported object storage · any cloud host · 100% self-hostable.

<br/>

[**Interactive Web Docs**](/docs) · [**Docs Hub**](docs/README.md) · [**Usage Guide**](docs/usage.md) · [**REST API**](docs/api.md) · [**Troubleshooting**](docs/troubleshooting.md) · [**Report Issue**](https://github.com/SudhirDevOps1/LinkForge/issues)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Feature Highlights](#-feature-highlights)
- [System Architecture](#-system-architecture)
- [Quick Start](#-quick-start)
- [Available Scripts](#-available-scripts)
- [Configuration & Environment Variables](#-configuration--environment-variables)
- [Database Schema Reference (21 Tables)](#-database-schema-reference-21-tables)
- [REST API Overview](#-rest-api-overview)
- [Multi-Cloud Deployment](#-multi-cloud-deployment)
- [Documentation Index](#-documentation-index)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌟 Overview

**LinkForge** is a production-ready, self-hostable link-in-bio builder, creator storefront, daily blog engine, and privacy-first analytics platform built with Next.js App Router, TypeScript, Drizzle ORM, and Tailwind CSS.

Creators can publish a personalized page with rich link cards, embedded media, scheduling, lead magnets, countdowns, newsletter capture, blog posts, digital products, and 1:1 booking — without recurring platform fees, proprietary data silos, or invasive third-party tracking.

### Why LinkForge?

- **Zero Vendor Lock-In** — swap between PostgreSQL, Neon, Supabase, Turso/libSQL, and Cloudflare D1, or between local disk, Backblaze B2, Cloudflare R2, AWS S3, MinIO, and Vercel Blob via environment variables.
- **Privacy-First Analytics** — no tracking cookies, salted SHA-256 visitor IP hashes, daily rollups for compact storage, in-browser DuckDB OLAP queries, and CSV/NDJSON/DuckDB exports.
- **Hardened Auth Stack** — Better Auth integration with WebAuthn passkeys, TOTP 2FA with recovery codes, studio session fallback, ALTCHA proof-of-work bot defense, and rate limiting (in-memory or Upstash Redis).
- **Encryption at Rest** — optional AES-256 field encryption for personal data (`db-cipher`) and AES-256-GCM encryption for stored media (`file-cipher`) with magic-byte validation.
- **Creator Business Tools** — storefront products, courses, mentorship booking, lead magnets, UPI/WhatsApp quick actions, newsletter subscribers, and a serverless object-storage blog with an in-app Markdown studio.
- **Developer Friendly** — REST API v1 with hashed API keys, signed webhooks (`X-LinkForge-Signature`), link health checker, integrations, profile JSON export/import, and an interactive `/docs` page.

---

## ✨ Feature Highlights

### 🔗 Link & Bento Builder
- **29 link types** — `link`, `file`, `video`, `audio`, `image`, `pdf`, `markdown`, `youtube`, `spotify`, `course`, `playlist`, `product`, `lead_magnet`, `countdown`, `contact`, `cal`, `substack`, `discord`, `telegram`, `twitch`, `x`, `instagram`, `tiktok`, `github`, `embed`, `whatsapp`, `upi`, `phone`, `email`.
- **Bento sizes** — `standard`, `wide`, `tall`, `feature`; switch between vertical list and Bento grid layouts.
- **Rich editing** — drag-and-drop reorder (`@dnd-kit`), pin/spotlight links, badge labels, scheduling and expiry, active/inactive toggle, duplicate, QR code per link, search and filters, thumbnails with lightbox, phone preview, and OpenGraph auto-fetch via SSRF-safe `safeFetch`.
- **Lead capture & conversion** — UPI payment generators, WhatsApp buttons, lead-magnet email capture, countdown timers, contact/inquiry forms, and newsletter subscribe blocks.
- **Link health checker** — one-click `/api/links/health` check probes web links with SSRF protections (`HEAD` with `GET` fallback, bounded redirects/timeouts, concurrency 4, max 50 links) and flags `Healthy`, `Redirects`, `Broken (404)`, `Timeout`, or `Blocked` badges in the editor.

### 🎨 Appearance & Profile
- Themes, layouts, accent colors, background gradients, avatar, typography, icon styles, custom CSS (sanitized), SEO title/description, favicon/meta pixels, custom domains (`_domain` route), and public profile rendering at `/[slug]`.
- Appearance editor, media manager, and profile export/import with optional encryption unlock.

### ✍️ Serverless Object-Storage Blog
- Markdown articles and manifests are stored directly in object storage under `blogs/${slug}/` (B2/S3/R2) with dual-manifest auto-healing.
- In-app Markdown studio with live editing, cover uploads, tags, and reading time.
- Public blog routes: `/[slug]/blog`, `/[slug]/blog/[postSlug]`.

### 🛍️ Creator Monetization Studio
- Store page (`/dashboard/store`), courses and playlists with syllabi, 1:1 mentorship booking, digital product/download fulfillment, direct 0% commission UPI payments, and Media Kit inquiry pages (`/[slug]/mediakit`).
- See [`docs/superprofile-monetization.md`](docs/superprofile-monetization.md).

### 📊 Privacy-First Analytics
- Cookie-free view/click tracking with salted SHA-256 IP hashes and edge geo headers.
- Analytics dashboard (`/dashboard/analytics`) with charts (Recharts), summary API, daily rollups, in-browser DuckDB OLAP view, and export (`csv`, formula-safe via `src/lib/csv.ts`, `ndjson.gz`, DuckDB SQL).
- Retention pruning via `ANALYTICS_RETENTION_DAYS`.

### 🔐 Authentication & Security
- Better Auth (`src/lib/auth/better-auth.ts`) with email/password, WebAuthn passkeys (`@better-auth/passkey`), TOTP 2FA + recovery codes, optional phone OTP, and organizations/admin/anonymous plugins.
- ALTCHA SHA-256 proof-of-work challenges on sensitive forms.
- Dual-bucket rate limiting with `Retry-After` headers; Upstash Redis supported automatically when configured.
- CSRF protection via strict `SameSite` cookies + origin/host verification on mutations.
- Hardened Content-Security-Policy: `'unsafe-eval'` is dev-only; production allows `'wasm-unsafe-eval'` for DuckDB, with `object-src 'none'`, `frame-ancestors 'self'`, and `worker-src 'self' blob:`.
- Multi-pass `sanitizeText()` / `sanitizeCss()` defense against stored XSS and CSS injection; SSRF-safe outbound fetch (`src/lib/outbound.ts`); HMAC-SHA256 signed webhooks.
- See [`docs/security.md`](docs/security.md).

### 📦 Universal Storage & Media
- Adapters for `local`, `b2`, `r2`, `s3`, `minio`, and `vercel-blob`.
- Direct client PUT via short-lived presigned tickets, magic-byte validation before commit, private proxy streaming with HTTP Range at `/api/file/[...key]`, and encrypted-at-rest file cipher (`LENC\x01`).
- Media manager with uploads, thumbnails, and file records.

### 🔌 Integrations & Developer API
- **Public REST API v1** (`/api/v1/profile`, `/api/v1/links`, `/api/v1/links/[id]`, `/api/v1/analytics`) authenticated with `Authorization: Bearer lfk_...` keys (shown once, SHA-256 hashed, prefix-indexed, revocable), per-key rate limits, and `X-RateLimit-*` headers. Full reference: [`docs/api.md`](docs/api.md).
- **Webhooks** for `click`, `view`, `subscribe`, `inquiry`, `test` with `X-LinkForge-Signature` HMAC-SHA256; auto-formatting for Discord, Slack, Google Apps Script, Stoat/Revolt, and generic receivers.
- **Integrations hub** — GitHub, RSS/Atom feed import, profile import/export, and API key management.

---

## 🏗️ System Architecture

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                     PRESENTATION (Next.js 16 App Router)                     │
│  Public /[slug] · Blog · Media Kit · /docs · Dashboard · Auth pages          │
│  Tailwind CSS 4 · Bento grid · Recharts · @dnd-kit · qrcode.react            │
└───────────────────────────────────┬──────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        SECURITY & REQUEST GATEWAY                            │
│  CSP & security headers · ALTCHA PoW · rate limits · origin checks           │
│  Zod validation + sanitizers · SSRF-safe outbound · db/file ciphers          │
└───────────────────────────────────┬──────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────┬────────────────────────┬──────────────────────────┐
│  API ROUTES (/api/*)     │  PUBLIC REST API v1    │  SERVER LIBRARIES        │
│  auth · links · media    │  Bearer lfk_ keys      │  analytics · webhooks    │
│  blog · profile · files  │  profile · links CRUD  │  outbound · storage      │
│  webhooks · keys · etc.  │  analytics summary     │  auth · design · mail    │
└──────────────────────────┴────────────────────────┴──────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        MULTI-DIALECT DATABASE (21 TABLES)                    │
│   PostgreSQL · Neon · Supabase · Turso/libSQL · Cloudflare D1                │
│   Drizzle ORM · auto-migrate · analytics rollups                             │
└──────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                    OBJECT STORAGE (local/b2/r2/s3/minio/vercel-blob)         │
│   Media & files · Blog markdown · presigned uploads · encrypted streaming    │
└──────────────────────────────────────────────────────────────────────────────┘
```

Deeper dive: [`docs/architecture.md`](docs/architecture.md).

---

## 🚀 Quick Start

**Prerequisites:** Node.js 22+ (CI, Docker and `.nvmrc` use Node 26 LTS), [pnpm](https://pnpm.io/) 12+ (repo uses `pnpm` exclusively), and a supported database (PostgreSQL locally via Docker, or Neon/Supabase/Turso cloud).

### 1. Clone the repository
```bash
git clone https://github.com/SudhirDevOps1/LinkForge.git
cd LinkForge
```

### 2. Install dependencies
```bash
pnpm install
```

### 3. Configure environment variables
```bash
cp .env.example .env
```
At minimum set:
```env
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DATABASE_PROVIDER="postgres"
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/linkforge"
AUTH_SECRET="<64-hex-chars>"
BETTER_AUTH_SECRET="<64-hex-chars>"
BETTER_AUTH_URL="http://localhost:3000"
STORAGE_PROVIDER="local"
UPLOAD_DIR="./uploads"
```
Generate secrets:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Every variable (databases, storage, Upstash, OAuth, analytics, email, encryption) is documented inline in [`.env.example`](.env.example).

### 4. Push/migrate the database schema
```bash
pnpm db:push          # PostgreSQL (Drizzle Kit push)
pnpm db:push:turso    # Turso / libSQL
pnpm db:push:d1       # Cloudflare D1
pnpm db:migrate       # Alternative: run scripts/auto-migrate.ts
```
LinkForge also includes a self-healing auto-migrator (`src/db/auto-migrate.ts`) that adds missing tables/columns on startup.

### 5. Run the dev server
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000), sign up at `/signup`, then visit `/dashboard`.

### Try the main flow
1. Sign up and claim your username/profile slug.
2. `Dashboard → Links`: add links, switch layout/sizes, pin or schedule them, run **Check Links**.
3. `Dashboard → Appearance`: customize theme, colors, avatar, SEO, custom CSS.
4. `Dashboard → Media`: upload files/images, copy public links or QR codes.
5. `Dashboard → Analytics`: view clicks/views, rollups, exports, DuckDB view.
6. `Dashboard → Settings`: create API keys and webhooks, manage 2FA/passkeys.
7. Visit `http://localhost:3000/<your-slug>` to see the public page.

Full walkthrough with tips and troubleshooting: [`docs/usage.md`](docs/usage.md).

### 🐳 Docker Quick Start (Prebuilt GHCR image)

Har release ke saath production image publish hoti hai: `ghcr.io/sudhirdevops1/linkforge:latest` (plus `vX.Y.Z`, `X.Y.Z`, `X.Y`, `sha-<short>` tags). Self-host karne ke liye Node/pnpm install karne ki zarurat nahi — only Docker.

```bash
cp .env.docker.example .env   # AUTH_SECRET / BETTER_AUTH_SECRET edit karein
docker compose pull app
docker compose --profile postgres up -d
curl -fsS http://localhost:3000/api/health
```

Plain `docker run` (external DB/storage ke saath):

```bash
docker run -d --name linkforge -p 3000:3000 --env-file .env \
  -v linkforge-uploads:/data/uploads \
  ghcr.io/sudhirdevops1/linkforge:latest
```

Complete guide (release tags, Compose profiles, secrets, volumes, backups, upgrades, reverse proxy/HTTPS, ARM64, troubleshooting): [`docs/docker.md`](docs/docker.md).

---

## 🧰 Available Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Start Next.js dev server |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | TypeScript check (`tsc --noEmit`) |
| `pnpm test` | Run Vitest unit suite (pure unit tests, no DB required) |
| `pnpm test:watch` | Vitest watch mode |
| `pnpm db:push` | Push Drizzle schema to PostgreSQL |
| `pnpm db:push:turso` | Push schema to Turso/libSQL |
| `pnpm db:push:d1` | Push schema to Cloudflare D1 |
| `pnpm db:migrate` | Run `scripts/auto-migrate.ts` |
| `pnpm cleanup:uploads` | Clean orphaned local uploads |
| `pnpm deploy:vercel` | Deploy to Vercel (`vercel --prod`) |
| `pnpm deploy:cloudflare` | Build & deploy with OpenNext Cloudflare |
| `pnpm deploy:netlify` | Deploy to Netlify (`netlify deploy --prod`) |

---

## ⚙️ Configuration & Environment Variables

The complete annotated list lives in [`.env.example`](.env.example). Core groups:

| Group | Key variables |
|---|---|
| **App** | `NEXT_PUBLIC_APP_URL`, `APP_DOMAIN`, `AUTH_SECRET`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `AUTH_PROVIDER` (`builtin` default, or external), `API_CORS_ORIGINS` |
| **Database** | `DATABASE_PROVIDER` (`postgres`/`neon`/`supabase`/`turso`/`d1`), `DATABASE_URL`, `NEON_DATABASE_URL`, `POSTGRES_URL`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `D1` binding |
| **Encryption** | `DB_ENCRYPTION_KEY`, `FILE_ENCRYPTION_KEY`, optional `B2_IS_PRIVATE` |
| **Storage** | `STORAGE_PROVIDER`/`STORAGE_DRIVER` (`local`/`b2`/`r2`/`s3`/`minio`/`vercel-blob`), `UPLOAD_DIR`, `B2_*`, `R2_*`, `AWS_*`, `MINIO_*`, `BLOB_READ_WRITE_TOKEN`, `MAX_UPLOAD_BYTES`, `B2_PRESIGN_*_EXPIRY_SEC` |
| **Bot defense & limits** | `ALTCHA_ENABLED`, `ALTCHA_HMAC_KEY`, `UPSTASH_REDIS_URL`, `UPSTASH_REDIS_TOKEN` |
| **Mail** | `MAIL_PROVIDER` (`console`/`smtp`/`mailhog`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `OTP_WEBHOOK_URL` |
| **Analytics** | `ANALYTICS_RETENTION_DAYS`, `ANALYTICS_SALT` |
| **Passkeys / OAuth** | `AUTH_RP_ID`, `AUTH_RP_NAME`, plus Google/GitHub/Discord OAuth credentials |

> Security note: production CSP removes `'unsafe-eval'`; only `'wasm-unsafe-eval'` remains for DuckDB WASM. `poweredByHeader` is disabled.

---

## 📋 Database Schema Reference (21 Tables)

| # | Table | Purpose |
|---|---|---|
| 1 | `users` | User identity, role, 2FA flag, bans, encrypted PII |
| 2 | `sessions` | Active sessions, tokens, IP, user-agent, org/impersonation metadata |
| 3 | `accounts` | OAuth provider links and credential pairs |
| 4 | `verifications` | Email/SMS one-time verification tokens |
| 5 | `passkeys` | WebAuthn credential IDs, public keys, counters, transports |
| 6 | `two_factors` | Encrypted TOTP secrets and recovery codes |
| 7 | `organizations` | Multi-tenant team workspaces |
| 8 | `members` | Organization memberships and roles |
| 9 | `invitations` | Time-limited team invitations |
| 10 | `profiles` | Bio page config: slug, display name, bio, theme, layout, SEO, custom CSS, pixels |
| 11 | `links` | Bio links/cards: type, size, position, badge, pin/spotlight, schedule, expiry |
| 12 | `events` | Privacy-preserving views/clicks (hashed IP, device, country, referrer) |
| 13 | `analytics_rollups` | Daily aggregate buckets (profile/date/device/country) |
| 14 | `subscribers` | Newsletter subscribers collected from public profiles |
| 15 | `media_files` | Registered assets with storage keys and URLs |
| 16 | `upload_tickets` | Short-lived presigned upload tokens |
| 17 | `webhooks` | Event endpoints with HMAC secrets |
| 18 | `api_keys` | Hashed developer REST keys (prefix, last-used, revoked) |
| 19 | `team_members` | Profile-level collaborators |
| 20 | `mail_outbox` | Queued outbound mail/reset emails |
| 21 | `password_reset_tokens` | Single-use password reset tokens |

Details: [`docs/database.md`](docs/database.md).

---

## 🌐 REST API Overview

Two API surfaces are exposed:

1. **Dashboard/session API** (`/api/*`) — cookie-authenticated routes used by the web app for profile, links, media, blog, webhooks, keys, analytics, files, etc.
2. **Public REST API v1** (`/api/v1/*`) — Bearer API-key authenticated, CORS-enabled, rate-limited (60/min default; analytics 30/min).

| Endpoint | Method | Description |
|---|---|---|
| `/api/v1/profile` | `GET` | Get the API key owner's profile and link count |
| `/api/v1/links` | `GET`, `POST` | List links (`?active=true\|false`) or create a link |
| `/api/v1/links/[id]` | `GET`, `PATCH`, `DELETE` | Read, update, or delete a link owned by the key |
| `/api/v1/analytics?days=7\|30\|90` | `GET` | Analytics summary for the profile |

```bash
curl -H "Authorization: Bearer lfk_<48-hex>" http://localhost:3000/api/v1/links
```
Full request/response schemas, error codes, pagination/rate-limit headers, and examples: [`docs/api.md`](docs/api.md).

Other notable routes:
- **Smart Short Links:** `/s/[code]` (device → geo → weighted A/B split + UTM pass-through + bot-filtered analytics)
- **Monetization & Storefront:** `/api/orders`, `/api/orders/[id]`, `/api/orders/checkout`, `/api/orders/download/[token]`, `/api/coupons`, `/api/coupons/[id]`, `/api/webhooks/razorpay`, `/api/webhooks/stripe`
- **Webhook Reliability:** `/api/webhooks`, `/api/webhooks/[id]`, `/api/webhooks/test`, `/api/webhooks/deliveries`, `/api/webhooks/deliveries/[id]/replay`, `/api/cron/webhooks`
- **Newsletter & Lead Magnets:** `/api/subscribe`, `/api/subscribe/unsubscribe`, `/api/subscribers`, `/api/broadcasts`, `/api/broadcasts/[id]`, `/api/broadcasts/[id]/send`
- **Ops & Media:** `/api/health`, `/api/cron/cleanup`, `/api/links/scrape`, `/api/links/health`, `/api/links/reorder`, `/api/media/presign`, `/api/media/complete`, `/api/file/[...key]`, `/api/blog`, `/api/analytics/export`, `/api/analytics/duckdb`, `/api/keys`, `/api/keys/[id]`, `/api/profile/export`, `/api/profile/import`, `/api/integrations/github`, `/api/integrations/feed`, `/api/auth/altcha`

---

## ☁️ Multi-Cloud Deployment

| Target | Recommended Setup | Command |
|---|---|---|
| **Vercel** | Neon Postgres + Backblaze B2/R2 | `pnpm deploy:vercel` |
| **Cloudflare** | Cloudflare D1 + R2 (OpenNext) | `pnpm deploy:cloudflare` |
| **Netlify** | Neon Postgres + B2/R2 | `pnpm deploy:netlify` |
| **Railway / Render** | Managed Postgres + S3 | Connect GitHub repo in dashboard |
| **Docker / GHCR** | Prebuilt release image (`linux/amd64`) + Compose | `docker compose pull app && docker compose --profile postgres up -d` |

**Docker releases:** every GitHub release publishes `ghcr.io/sudhirdevops1/linkforge` with version tags (`vX.Y.Z`, `X.Y.Z`, `X.Y`, `sha-<short>`) and rolling `latest` for stable releases. Compose profiles support local Postgres, MinIO, MailHog, or external Neon/Supabase/Turso + B2/R2/S3.

Environment-specific walkthroughs: [`docs/docker.md`](docs/docker.md), [`docs/deployment.md`](docs/deployment.md), and [`docs/production.md`](docs/production.md).

---

## 📚 Documentation Index

All docs live in [`docs/`](docs/README.md) (hub) and in the in-app interactive docs at `/docs`.

**New / core guides**
- [**Docs Hub**](docs/README.md) — map of every document, recommended reading order, and where to look for each task.
- [**Docker & Self-Hosting**](docs/docker.md) — GHCR release image tags, `docker run`, Compose profiles, env/secrets, persistent volumes, backups, upgrades/rollbacks, reverse proxy/HTTPS, local build, ARM64, and troubleshooting.
- [**Usage Guide**](docs/usage.md) — end-to-end walkthrough of signup, dashboard, link editor, appearance, media, analytics, blog, store, API keys, webhooks, health checker, and public pages.
- [**REST API Reference**](docs/api.md) — public v1 endpoints, auth, CORS, rate limits, payloads, webhooks, errors, and `curl` examples.
- [**Architecture**](docs/architecture.md) — layers, directory map, request lifecycle, analytics pipeline, storage, auth, and security design.
- [**Contributing**](docs/contributing.md) — local workflow with pnpm, coding conventions, DB migrations, tests, commit/PR checklist.

**Deep-dive docs**
- [**Authentication & Passkeys**](docs/auth.md) — Better Auth, WebAuthn, TOTP 2FA, OTP, organizations, external providers.
- [**Database Architecture**](docs/database.md) — 21-table schema, multi-dialect Drizzle setup, auto-migration.
- [**Storage Providers**](docs/storage.md) — local, Backblaze B2, Cloudflare R2, AWS S3, MinIO, Vercel Blob.
- [**Media & Upload Engine**](docs/media.md) — presigned tickets, magic-byte verification, stream proxy.
- [**Security Model**](docs/security.md) — ALTCHA PoW, rate limits, encryption, CSP, sanitizers, SSRF, webhooks.
- [**Serverless Daily Blog**](docs/daily-blog-b2.md) — dual manifest auto-healing and S3 blog storage.
- [**Creator Monetization**](docs/superprofile-monetization.md) — courses, mentorship, downloads, direct payments.
- [**Multi-Cloud Deployment**](docs/deployment.md) — Vercel, Cloudflare, Netlify, Railway, Render, Docker/GHCR.
- [**Production Readiness**](docs/production.md) — operational checklist, backups, health monitoring.
- [**Troubleshooting**](docs/troubleshooting.md) — fixes for database, auth, webhook, deployment, storage, and rate-limit errors.
- Historical planning docs: [`NEXT-PATCH-PRD.md`](docs/NEXT-PATCH-PRD.md), [`NEXT-PATCH-TODO.md`](docs/NEXT-PATCH-TODO.md) (archival; some checkboxes are stale).

---

## 🤝 Contributing

Contributions are welcome! Please read [`docs/contributing.md`](docs/contributing.md) before opening a PR. Run before submitting:

```bash
pnpm typecheck
pnpm test
pnpm lint
```

---

## 📄 License

LinkForge is licensed under the [MIT License](LICENSE).
