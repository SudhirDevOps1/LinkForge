# 🏗️ LinkForge Architecture

This document explains how LinkForge is structured, how a request flows through the system, and where to make changes.

---

## 1. High-Level Layers

```text
Browser
  │
  ├── Public pages (App Router, RSC + client components)
  │     /[slug], /[slug]/blog, /[slug]/blog/[postSlug], /[slug]/mediakit, /_domain
  │
  ├── Dashboard (client-heavy editors)
  │     /dashboard/*  → fetch() → /api/*
  │
  └── Auth pages
        /login, /signup, /forgot-password, /reset-password

Next.js App Router (Node runtime route handlers, some edge-compatible paths)
  │
  ├── src/proxy.ts            → request gate / session cookie handling
  ├── src/lib/api.ts          → handle(), json(), ApiError, assertSameOrigin, guardRateLimit
  ├── src/lib/auth/*          → session bridge (Better Auth + studio sessions)
  ├── src/lib/validations     → Zod schemas + sanitizeText()/sanitizeCss()
  ├── src/lib/rate-limit.ts   → memory or Upstash Redis sliding windows
  ├── src/lib/outbound.ts     → SSRF-safe safeFetch (DNS pin, public IPs, redirects, timeout)
  ├── src/lib/analytics/*     → event tracking, summaries, rollups, DuckDB export
  ├── src/lib/webhooks.ts     → formatted, HMAC-signed deliveries
  ├── src/lib/storage/*       → local / S3-compatible / Vercel Blob adapters
  ├── src/lib/link-check.ts   → URL health probing + batch concurrency
  ├── src/lib/api-v1.ts       → v1 serializers + CORS helpers
  ├── src/lib/link-patch.ts   → shared link update normalisation
  └── src/db/*                → Drizzle schema (PG + SQLite), provider selection, auto-migrate
        │
        ├── PostgreSQL / Neon / Supabase / Turso (libSQL) / Cloudflare D1
        └── Object storage (local disk / B2 / R2 / S3 / MinIO / Vercel Blob)
```

---

## 2. Directory Map

| Path | Responsibility |
|---|---|
| `src/app/(public)/[slug]/...` | Public bio page, blog list/post, media kit; `_domain` for custom domain routing |
| `src/app/(auth)/...` | Login, signup, forgot/reset password |
| `src/app/(dashboard)/dashboard/...` | Overview, links, appearance, media, analytics, blog, store, subscribers, integrations, settings |
| `src/app/api/...` | Session REST routes (auth, profile, links, media, files, analytics, blog, subscribers, keys, webhooks, integrations, health, v1) |
| `src/app/docs/page.tsx` | Interactive in-app docs (deployments, webhooks, troubleshooting, database, security, monetization) |
| `src/app/r/[linkId]/route.ts` | Tracked click redirect endpoint (records click + redirects to target) |
| `src/components/` | Feature UI: `links-editor.tsx`, `appearance-editor.tsx`, `media-manager.tsx`, `blog-studio.tsx`, creator/superprofile studio, analytics charts, duckdb view, settings panels, share/QR components |
| `src/lib/` | Server/shared logic (see layer list above), crypto, mail, design |
| `src/config/` | `auth.config.ts`, `db.config.ts`, `storage.config.ts` provider resolution |
| `src/db/` | `schema.ts` (PostgreSQL), `schema.sqlite.ts`, `index.ts` (provider-aware Drizzle client), `auto-migrate.ts`, `providers/` |
| `scripts/` | `auto-migrate.ts`, `cleanup-uploads.ts`, SQL reset helpers |
| `tests/` | Vitest pure-unit suites (12 files / 179 tests) |
| `docs/` | This documentation set |
| `next.config.ts` | Security headers, CSP (dev vs prod eval), poweredByHeader off, image config |

---

## 3. Request Lifecycle

### Dashboard mutation example: `PATCH /api/links/[id]`
1. `src/proxy.ts` handles session/cookie checks at the edge layer.
2. Route handler wrapped in `handle(async (req, ctx) => ...)`:
   - `assertSameOrigin(req)` blocks cross-origin mutations (CSRF).
   - `guardRateLimit(req, "links:update", 60)` applies a sliding-window bucket (Upstash if configured, else in-memory).
   - `requireUser()` resolves the session user + profile.
   - `parseOrThrow(linkUpdateSchema, body)` validates + sanitizes input.
   - `buildLinkPatch(input)` (`src/lib/link-patch.ts`) normalizes nullable text/date fields and stamps `updatedAt`.
   - Drizzle update scoped by `and(eq(links.id, id), eq(links.profileId, profile.id))`.
   - `json(...)` returns typed JSON; thrown `ApiError`s become `{ error }` with the right status.
3. The same `buildLinkPatch` is reused by `PATCH /api/v1/links/[id]` so dashboard and API semantics stay identical.

### Public REST API v1 lifecycle
1. `guardV1(req, { limit })` (`src/lib/api-key-auth.ts`):
   - Parses `Authorization: Bearer lfk_<48 hex>`, hashes with SHA-256, loads `api_keys` + user + profile.
   - Rejects revoked/unknown keys with `401` + CORS headers.
   - Touch-updates `lastUsedAt` best-effort.
   - Applies rate limit keyed by `v1:${key.prefix}`, adds `X-RateLimit-*` headers; `429` includes `Retry-After`.
2. Handlers use `serializeV1Link()` (`src/lib/api-v1.ts`) for a stable JSON contract, and always return `v1CorsHeaders()`.
3. Ownership is enforced by querying with `profileId = ctx.profile.id` on every item route.

### Public page render: `/[slug]`
- Resolves profile by slug (or session profile on preview), loads links ordered by position.
- Filters visibility by `isActive`, `scheduledAt <= now`, `expiresAt > now`.
- Records a `view` event asynchronously (hashed IP, device, country from edge headers, referrer); no cookies.
- Applies theme/design preferences (`DesignPrefs` from `src/lib/design.ts`, custom CSS sanitized by `sanitizeCss`).
- If `profilePassword` is set, shows the unlock gate (`/api/profile/unlock`); `noIndex` controls robots metadata.
- Renders list or Bento grid; link clicks go through `/r/[linkId]` (or direct tracking endpoint) which records a `click` event and redirects.

---

## 4. Authentication & Sessions

- **Better Auth** (`src/lib/auth/better-auth.ts`) uses `@better-auth/drizzle-adapter`, plus `passkey`, `admin`, `anonymous`, `organization`, `phoneNumber`, and `twoFactor` plugins.
- A **session bridge** (`src/lib/auth/index.ts`) keeps the web app's `requireUser()` API consistent and also supports a built-in credential/session model for zero-config deployments. Cookies are `httpOnly`, `SameSite=Lax`, `Secure` in production.
- **ALTCHA** proof-of-work (`/api/auth/altcha`) protects login, signup, password reset, 2FA reset, and newsletter subscribe.
- **Rate limiting** is shared across auth routes with dual buckets (origin IP + target account) plus per-route limits.
- Optional **external providers** (`src/lib/auth/external.ts`, `AUTH_PROVIDER`) map remote identities onto the unified local `users` row. See [auth.md](auth.md).

---

## 5. Data Layer

- `src/db/schema.ts` defines 21 tables for PostgreSQL; `schema.sqlite.ts` mirrors for SQLite dialects (Turso/D1).
- Provider selection in `src/config/db.config.ts` (`DATABASE_PROVIDER` = `postgres | neon | supabase | turso | d1`) chooses the driver in `src/db/index.ts` / `src/db/providers/`.
- Drizzle Kit configs: `drizzle.config.ts`, `drizzle.config.turso.ts`, `drizzle.config.d1.ts`.
- `src/db/auto-migrate.ts` self-heals missing tables/columns on startup and can be invoked via `POST /api/db/migrate`.
- Analytics data model:
  - `events` — raw rows (profile, link, type, referrer, country, device, browser, OS, hashed IP, createdAt).
  - `analytics_rollups` — daily aggregated buckets (`src/lib/analytics/rollups.ts`: `syncDailyRollups`, `getRollupAnalytics`).
  - Daily rollups keep long-term storage compact; `ANALYTICS_RETENTION_DAYS` prunes raw events.

---

## 6. Storage & Media Pipeline

1. Client asks `/api/media/presign` (or `/api/storage/presign-upload`) → server creates an `upload_tickets` row and returns a presigned PUT URL (S3-compatible providers) or local upload instructions.
2. Client uploads bytes directly to storage (or local endpoint).
3. Client calls `/api/media/complete` → server verifies the ticket, fetches/inspects bytes, validates MIME/magic bytes via `file-type`, encrypts if configured (`file-cipher`: AES-256-GCM, `LENC\x01` header), records `media_files`.
4. Public/private delivery uses `/api/file/[...key]` which streams with HTTP Range (206) and decrypts on the fly for authenticated/private reads.
5. Storage adapters: `src/lib/storage/{local,s3,b2,r2,vercel-blob}` with `src/config/storage.config.ts`. See [storage.md](storage.md), [media.md](media.md).

---

## 7. Outbound Network Safety

`src/lib/outbound.ts` provides `safeFetch()` used by:
- Webhooks (`src/lib/webhooks.ts`)
- OpenGraph scraper (`/api/links/scrape`)
- Link health checker (`src/lib/link-check.ts`)

Controls: scheme allow-list, hostname resolution, DNS pinning, private/loopback/link-local/metadata IP blocking, bounded redirect handling, timeout, and max response sizes. Any unsafe target throws `UnsafeOutboundError` → surfaced as `400` (scrape) or `status: "blocked"` (health check).

---

## 8. Security Architecture

| Concern | Implementation |
|---|---|
| XSS | React escaping, URL scheme validation, multi-pass `sanitizeText`/`sanitizeCss` (`src/lib/validations/index.ts`, `src/lib/design.ts`), strict CSP in `next.config.ts` |
| CSP | `default-src 'self'`; `script-src` self + Turnstile + jsDelivr; `'unsafe-eval'` dev-only; `'wasm-unsafe-eval'` prod-only (DuckDB); `object-src 'none'`; `worker-src 'self' blob:`; `frame-ancestors 'self'` |
| Headers | `nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies: none`, HSTS, `poweredByHeader: false` |
| CSRF | SameSite cookies + `assertSameOrigin` on mutations |
| Brute force | ALTCHA PoW + dual-bucket rate limits + constant-time dummy hash check |
| Encryption | `db-cipher` for sensitive fields, `file-cipher` for stored media |
| SSRF | `safeFetch` for all user-supplied URLs |
| API keys | SHA-256 hashed at rest, prefix-indexed, revocable, rate-limited |
| Webhooks | HMAC-SHA256 `X-LinkForge-Signature` |
| Path traversal | `sanitizeKey()` in `src/lib/storage/index.ts`, prefixed streaming checks |
| SQL injection | Drizzle parameterized queries everywhere |

Full detail with tests: [security.md](security.md).

---

## 9. Frontend Structure

- Next.js App Router with server components for pages and client components for editors.
- Styling: Tailwind CSS 4 with utility classes; shared UI primitives (`Button`, etc.) and `sonner` toasts.
- Editors keep local state and call JSON APIs; mutations show optimistic updates or refetch.
- Charts via Recharts; drag-and-drop via `@dnd-kit`; QR codes via `qrcode`/`qrcode.react`.
- The links editor (`src/components/links-editor.tsx`) integrates search/filter, thumbnails/lightbox, duplicate, QR dialog, OG fetch, UPI/WhatsApp generators, badge/spotlight, scheduling, pin, active toggle, preview, drag reorder, and the health-check status badges.

---

## 10. Extending LinkForge

### Add a new session API route
1. Create `src/app/api/<area>/route.ts` or `.../[id]/route.ts`.
2. Wrap with `handle(...)`, call `assertSameOrigin(req)` for mutations, `guardRateLimit(...)`, `requireUser()`.
3. Validate body with a Zod schema in `src/lib/validations/index.ts` (apply `sanitizeText`/`sanitizeCss` where relevant).
4. Return `json(...)`; throw `ApiError(status, message)` on errors.
5. Add pure helper tests if you introduce logic (no DB in unit tests).

### Add a v1 endpoint
Follow `src/app/api/v1/links/[id]/route.ts`: `guardV1(req)` + `serializeV1Link` + `v1Options` for CORS + ownership filters on `profileId`. Document it in [api.md](api.md).

### Add a link type
1. Append to `LINK_TYPES` in `src/lib/validations/index.ts`.
2. Add icon/label/rendering in the links editor and public link-card renderers/components.
3. Add any embed handling; update tests if needed.

### Add a database column
1. Update both `src/db/schema.ts` and `src/db/schema.sqlite.ts`.
2. Add a non-destructive migration path in `src/db/auto-migrate.ts` (`ADD COLUMN IF NOT EXISTS` pattern).
3. Run `pnpm db:push` (and dialect-specific push where relevant).

See [contributing.md](contributing.md) for the full workflow.
