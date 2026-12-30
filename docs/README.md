<div align="center">
  <img src="../public/docs-banner.svg" alt="LinkForge Documentation Hub" width="100%" />
</div>

<br/>

# 📚 LinkForge Documentation Hub

Welcome to the LinkForge documentation. Start here to find the right guide for your task.

> **New here?** Read in this order: [README quick start](../README.md#-quick-start) → [Usage Guide](usage.md) → [Architecture](architecture.md) → [API Reference](api.md).  
> In the app, an interactive version of key guides is available at [`/docs`](/docs).

---

## 🧭 Start by Task

| I want to… | Read this |
|---|---|
| Install and run LinkForge locally | [README → Quick Start](../README.md#-quick-start) |
| Self-host with Docker / use the GHCR release image | [Docker & Self-Hosting Guide](docker.md) |
| Learn every dashboard screen and feature | [Usage Guide](usage.md) |
| Call the public REST API from scripts/apps | [API Reference](api.md) |
| Use webhooks (Discord, Slack, Google Sheets, custom) | [API Reference → Webhooks](api.md#-webhooks) and `/docs` → Webhooks & Sheets |
| Understand how the codebase is organized | [Architecture](architecture.md) |
| Configure a database | [Database Architecture](database.md) |
| Configure storage / uploads | [Storage Providers](storage.md), [Media Engine](media.md) |
| Set up authentication, passkeys, 2FA, OAuth | [Authentication](auth.md) |
| Understand security hardening (CSP, sanitizers, SSRF, encryption) | [Security Model](security.md) |
| Set up the object-storage blog | [Daily Blog Engine](daily-blog-b2.md) |
| Set up store, courses, mentorship, payments | [Creator Monetization](superprofile-monetization.md) |
| Deploy to Vercel, Cloudflare, Netlify, Railway, Render | [Deployment Guide](deployment.md), [Production Checklist](production.md) |
| Fix an error or failed setup step | [Troubleshooting](troubleshooting.md) |
| Contribute code or docs | [Contributing](contributing.md) |

---

## 📖 Core Guides

### 1. [Usage Guide](usage.md)
Complete end-to-end walkthrough: account creation, dashboard tour, link editor (29 link types, Bento layouts, scheduling, badges, QR codes, OG auto-fetch, **link health checker**), appearance editor, media manager, analytics, blog studio, store/monetization, subscribers, API keys, webhooks, profile export/import, public pages, plus shortcuts and best practices.

### 2. [REST API Reference](api.md)
- Public REST API v1 endpoints: `/api/v1/profile`, `/api/v1/links`, `/api/v1/links/[id]`, `/api/v1/analytics`.
- API key creation, storage (SHA-256 hashed), rate limits (`X-RateLimit-*`, `Retry-After`), CORS (`API_CORS_ORIGINS`).
- Payload schemas, error codes, and `curl`/JavaScript examples.
- Webhooks: supported events, `X-LinkForge-Signature` HMAC verification example, platform formatting.
- Session API route map and link health/OG scrape helpers.

### 3. [Architecture](architecture.md)
- High-level layers, directory map, request lifecycle.
- Auth, storage, analytics/rollups/DuckDB, blog, and integration flows.
- Security design decisions (CSP, sanitizers, SSRF guard, encryption, rate limiting).
- How to add a new API route / link feature.

### 4. [Contributing](contributing.md)
- pnpm-only workflow, Node requirements, no-lockfile notes.
- Code style, validation/sanitizer rules, DB schema change process.
- Testing strategy (`pnpm test` runs pure unit tests; no DB needed), typecheck/lint gates, commit and PR checklist.

### 5. [Docker & Self-Hosting (GHCR)](docker.md)
- Published image `ghcr.io/sudhirdevops1/linkforge`, release tags (`vX.Y.Z`, `X.Y.Z`, `X.Y`, `sha-*`, `latest`), and release-please → build.yml publish flow.
- `docker run` and Compose quick starts; profiles for PostgreSQL, MinIO, MailHog, or full stack.
- Env/secrets, persistent volumes, backups/restores, upgrades/rollbacks, reverse proxy/HTTPS, local builds, ARM64 notes, and troubleshooting.

---

## 🔬 Deep-Dive Reference

| Document | Focus |
|---|---|
| [Authentication & Passkeys](auth.md) | Better Auth setup, WebAuthn passkeys, TOTP 2FA, phone OTP, organizations, external provider adapters, session bridge |
| [Database Architecture](database.md) | 21-table schema, PostgreSQL/Neon/Supabase/Turso/D1 providers, Drizzle configs, auto-migrate, seeding/reset |
| [Storage Providers](storage.md) | `local`, Backblaze B2, Cloudflare R2, AWS S3, MinIO, Vercel Blob; env vars, CORS, presigning |
| [Media & Upload Engine](media.md) | Presigned upload tickets, magic-byte validation, file encryption (`file-cipher`), `/api/file/[...key]` proxy streaming with Range |
| [Security Model](security.md) | Threat matrix, ALTCHA PoW, dual-bucket rate limiting, db/file encryption, CSP headers, multi-pass sanitizers, SSRF guard, webhooks |
| [Serverless Daily Blog](daily-blog-b2.md) | Object storage layout (`blogs/${slug}/`), dual manifests, markdown studio, public routes |
| [Creator Monetization](superprofile-monetization.md) | Courses, playlists, products, mentorship, lead magnets, UPI/WhatsApp CTAs, media kit inquiries |
| [Docker & Self-Hosting](docker.md) | GHCR release image, tags, `docker run`, Compose profiles, env/secrets, volumes, backups, upgrades, reverse proxy/HTTPS, local build, ARM64, troubleshooting |
| [Multi-Cloud Deployment](deployment.md) | Vercel, Cloudflare Pages/Workers (OpenNext + D1 + R2), Netlify, Railway, Render, Docker/GHCR |
| [Production Readiness](production.md) | Env hardening, backups, health checks, monitoring, operational checklist |
| [Troubleshooting](troubleshooting.md) | Database, auth, webhook/Apps Script, deployment/build, storage/media, and rate-limit errors with fixes |

### Historical / planning documents
These are kept for context and may contain stale checkboxes or pre-pnpm commands:
- [NEXT-PATCH-PRD.md](NEXT-PATCH-PRD.md) — original hardening/feature PRD.
- [NEXT-PATCH-TODO.md](NEXT-PATCH-TODO.md) — historical task checklist (many items are already implemented).

---

## 🗺️ Quick Facts

| Item | Value |
|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript 5.9 |
| Styling | Tailwind CSS 4 |
| Database | Drizzle ORM 0.45 · PostgreSQL / Neon / Supabase / Turso (libSQL) / Cloudflare D1 |
| Storage | local · b2 · r2 · s3 · minio · vercel-blob |
| Public routes | `/[slug]`, `/[slug]/blog`, `/[slug]/blog/[postSlug]`, `/[slug]/mediakit`, `/s/[code]`, `/_domain` |
| Dashboard routes | `/dashboard`, `/dashboard/links`, `/dashboard/appearance`, `/dashboard/media`, `/dashboard/analytics`, `/dashboard/blog`, `/dashboard/store`, `/dashboard/subscribers`, `/dashboard/integrations`, `/dashboard/settings` |
| Auth routes | `/login`, `/signup`, `/forgot-password`, `/reset-password` |
| Cron & Maintenance | `GET/POST /api/cron/webhooks`, `GET/POST /api/cron/cleanup` (`Bearer CRON_SECRET`) |
| Health probe | `GET /api/health` |
| Tests | `pnpm test` (Vitest, 17 files / 229 tests, pure unit — no database or network required) |
| Database schema | 25 tables (`+ coupons`, `orders`, `webhook_deliveries`, `broadcasts`, auto-migrated) |
| Package manager | `pnpm` only |

---

## 📌 Documentation Conventions

- Commands use `pnpm` (never `npm`/`yarn`).
- Environment variables are documented in [`.env.example`](../.env.example); copy it to `.env`.
- Security claims are verified by tests in [`tests/`](../tests) — e.g. `tests/sanitize.test.ts`, `tests/link-health.test.ts`, `tests/api-v1.test.ts`, `tests/security.test.ts`.
- Found something outdated? Please open a PR following [Contributing](contributing.md).
