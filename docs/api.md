# 🌐 LinkForge REST API Reference

LinkForge exposes two API surfaces:

1. **Public REST API v1** (`/api/v1/*`) — intended for scripts, mobile apps, and third-party integrations. Authenticated with a Bearer API key, CORS-enabled, rate-limited with standard headers.
2. **Dashboard session API** (`/api/*`) — cookie-authenticated routes used internally by the web app (and usable from same-origin browser code). CSRF origin checks apply to mutations.

Base URL locally: `http://localhost:3000`. In production: your `NEXT_PUBLIC_APP_URL` / custom domain.

---

## 🔑 API Keys

Create keys in **Dashboard → Settings → API Keys** or via the session API:

```http
POST /api/keys
Content-Type: application/json

{ "name": "my-sync-script" }
```

Response (`201`):
```json
{
  "key": { "id": "uuid", "name": "my-sync-script", "prefix": "lfk_a1b2c3d4", "createdAt": "..." },
  "rawKey": "lfk_<48 hex characters>"
}
```

- `rawKey` is returned **only once**. Store it in a secret manager.
- The server stores only a SHA-256 hash plus a 12-character prefix.
- Format: `lfk_` + 48 lowercase hex characters (total 52 chars).
- Revoke: `DELETE /api/keys/{id}` (sets `revokedAt`). Revoked or unknown keys get `401`.
- `GET /api/keys` lists keys without secrets (`id`, `name`, `prefix`, `lastUsedAt`, `revoked`, `createdAt`).
- Last-used time is updated best-effort on every successful v1 request.
- Keys are scoped to their owning user's **first profile**.

### Authentication header
```http
Authorization: Bearer lfk_<48 hex characters>
```

### Rate limits
| Scope | Default limit |
|---|---|
| `/api/v1/*` | 60 requests / window per key |
| `/api/v1/analytics` | 30 requests / window per key |

Every v1 response includes:
```http
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 59
X-RateLimit-Reset: 1767225600   # Unix epoch seconds
Access-Control-Allow-Origin: *
```
On `429 Too Many Requests`:
```json
{ "error": "Rate limited", "retryAfter": 42 }
```
with `Retry-After: 42`.

### CORS
Set `API_CORS_ORIGINS` to a comma-separated allow-list (e.g. `https://app.example.com,https://admin.example.com`). Behavior:

- Unset or `*` → `Access-Control-Allow-Origin: *`.
- Allow-list → only an allow-listed `Origin` is reflected, with `Vary: Origin`; other origins receive the first configured origin (browsers enforce the mismatch).
- Allowed methods: `GET, POST, PATCH, DELETE, OPTIONS`; allowed headers: `Authorization, Content-Type`; preflight cache `86400s`.

`OPTIONS` preflight is handled on every v1 route and returns `204`.

### Error format
```json
{ "error": "Human-readable message" }
```
| Status | Meaning |
|---|---|
| `400` | Invalid JSON / validation failed (message lists the first Zod issue) |
| `401` | Missing, malformed, unknown, or revoked API key |
| `404` | Resource not found (or belongs to another profile) |
| `429` | Rate limited — honor `Retry-After` |
| `500` | Unexpected server error |

All links returned by v1 use a stable serialized shape:

```json
{
  "id": "uuid",
  "title": "Portfolio",
  "url": "https://example.com",
  "description": "My work",
  "icon": "link",
  "type": "link",
  "size": "standard",
  "badge": null,
  "thumbnailUrl": null,
  "isActive": true,
  "isPinned": false,
  "isSpotlight": false,
  "position": 0,
  "scheduledAt": null,
  "expiresAt": null,
  "createdAt": "2026-01-02T03:04:05.000Z",
  "updatedAt": "2026-01-03T03:04:05.000Z"
}
```
Dates are ISO 8601 strings or `null`. `profileId` is never exposed.

---

## 1. `GET /api/v1/profile`

Returns the API key owner's profile summary and link count.

```bash
curl -s \
  -H "Authorization: Bearer lfk_<...>" \
  http://localhost:3000/api/v1/profile
```

```json
{
  "profile": {
    "slug": "creator",
    "displayName": "Creator Name",
    "bio": "Designer & developer",
    "avatarUrl": "/api/file/...",
    "theme": "midnight",
    "layout": "bento",
    "seoTitle": "Creator | Links",
    "seoDescription": "All my links in one place",
    "isPublished": true,
    "linkCount": 12
  }
}
```

---

## 2. `GET /api/v1/links`

Returns all links for the profile ordered by `position` ascending.

Query parameter:
- `active=true` → only active links
- `active=false` → only inactive links

```bash
curl -s -H "Authorization: Bearer lfk_<...>" \
  "http://localhost:3000/api/v1/links?active=true"
```

```json
{ "links": [ { "id": "uuid", "title": "Portfolio", "...": "..." } ] }
```

---

## 3. `POST /api/v1/links`

Create a link. Position is set to `(current max position) + 1`.

Body fields (validated by `linkCreateSchema`):

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | string | ✅ | 1–120 chars, sanitized |
| `url` | string | ✅ | max 2048; `http(s)://`, `mailto:`, `tel:`, or `upi:` |
| `description` | string | ❌ | max 200 chars, sanitized, default `""` |
| `icon` | string | ❌ | max 100, default `"link"` |
| `type` | enum | ❌ | one of the 29 `LINK_TYPES` (default `"link"`) |
| `size` | enum | ❌ | `standard` \| `wide` \| `tall` \| `feature` (default `standard`) |
| `thumbnailUrl` | string \| null | ❌ | http(s) URL |
| `badge` | string \| null | ❌ | max 40, sanitized |
| `isPinned` | boolean | ❌ | default `false` |
| `isSpotlight` | boolean | ❌ | default `false` |
| `scheduledAt` | string \| null | ❌ | ISO date; empty/invalid → `null` |
| `expiresAt` | string \| null | ❌ | ISO date; empty/invalid → `null` |

`LINK_TYPES`: `link`, `file`, `video`, `audio`, `image`, `pdf`, `markdown`, `youtube`, `spotify`, `course`, `playlist`, `product`, `lead_magnet`, `countdown`, `contact`, `cal`, `substack`, `discord`, `telegram`, `twitch`, `x`, `instagram`, `tiktok`, `github`, `embed`, `whatsapp`, `upi`, `phone`, `email`.

```bash
curl -s -X POST http://localhost:3000/api/v1/links \
  -H "Authorization: Bearer lfk_<...>" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "My Portfolio",
    "url": "https://example.com",
    "description": "Projects and case studies",
    "type": "link",
    "size": "feature",
    "badge": "New",
    "isPinned": true
  }'
```

Response `201`: `{ "link": { ...serialized link... } }`  
Invalid payload → `400 { "error": "Invalid link payload" }`.

---

## 4. `GET /api/v1/links/{id}`

Fetch one link owned by the key's profile. Returns `404 { "error": "Link not found" }` when missing or owned by another profile.

```json
{ "link": { "id": "uuid", "title": "My Portfolio", "...": "..." } }
```

---

## 5. `PATCH /api/v1/links/{id}`

Partially update a link. Accepts any `POST` field plus:

| Field | Type | Notes |
|---|---|---|
| `position` | integer | 0–10000 |
| `isActive` | boolean | show/hide on public page |

Semantics:
- Omitted (`undefined`) fields are untouched.
- `scheduledAt` / `expiresAt`: `""`, `null`, or invalid date → stored as `null`; valid date string → `Date`.
- `thumbnailUrl` / `badge`: `""` or `null` → stored as `null`.
- `updatedAt` is always stamped.

```bash
curl -s -X PATCH http://localhost:3000/api/v1/links/<link-id> \
  -H "Authorization: Bearer lfk_<...>" \
  -H "Content-Type: application/json" \
  -d '{ "title": "Updated title", "isActive": false, "expiresAt": null }'
```

Response `200`: `{ "link": { ...updated... } }`.

---

## 6. `DELETE /api/v1/links/{id}`

Delete a link owned by the profile.

```json
{ "ok": true, "id": "uuid" }
```

`404 { "error": "Link not found" }` if not found/owned.

---

## 7. `GET /api/v1/analytics?days=7|30|90`

Returns the analytics summary for the profile. `days` must be `7`, `30`, or `90`; anything else defaults to `7`. Rate limit: 30/window.

```bash
curl -s -H "Authorization: Bearer lfk_<...>" \
  "http://localhost:3000/api/v1/analytics?days=30"
```

Response: the same summary object as `GET /api/analytics` (dashboard): totals (views, clicks, unique visitors), daily series, top links, device/browser/OS, country, and referrer breakdowns. See `src/lib/analytics/index.ts` (`getAnalyticsSummary`) for the exact field set of the deployed version.

---

## 🪝 Webhooks

Manage webhooks from **Settings → Webhooks** or the session API:

| Route | Method | Purpose |
|---|---|---|
| `/api/webhooks` | `GET`, `POST` | List / create webhooks |
| `/api/webhooks/{id}` | `PATCH`, `DELETE` | Update (url, events, active) / delete |
| `/api/webhooks/test` | `POST` | Send a test event (`{ "id": "<uuid>" }`) |

Create payload (`webhookSchema`):
```json
{
  "url": "https://hooks.example.com/linkforge",
  "events": ["click", "subscribe", "inquiry"],
  "isActive": true
}
```
- `url` must be `http://` or `https://` (max 2048).
- `events` is a non-empty subset of `click`, `view`, `subscribe`, `inquiry`; default `["click", "subscribe", "inquiry"]`.
- Stoat/Revolt web front-end URLs (`https://stoat.chat/webhooks/...`, `https://revolt.chat/webhooks/...`) are auto-normalized to their API hosts.

### Event payload
Generic receivers (and the signed body) receive:
```json
{
  "event": "click",
  "timestamp": "2026-01-01T12:00:00.000Z",
  "data": { "linkId": "...", "linkTitle": "...", "profileSlug": "..." }
}
```
Events: `click`, `view`, `subscribe`, `inquiry`, and `test` (only dispatched via the test endpoint). Known platforms (Discord, Slack, Google Apps Script/Sheets, Stoat/Revolt) get platform-formatted bodies.

### Request headers
```http
Content-Type: application/json
X-LinkForge-Event: click
X-LinkForge-Signature: <hex hmac-sha256 of raw body using webhook secret>
```
Use the *formatted* body that is actually sent (for Discord/Slack that is their message JSON, not the generic envelope) as the signed bytes.

### Verifying the signature (Node.js)
```js
import crypto from "node:crypto";

export function verifyLinkForgeWebhook(rawBody, signatureHex, secret) {
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signatureHex || "", "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// In a raw-body handler (e.g. Next.js route handler reading `await req.text()`):
// const ok = verifyLinkForgeWebhook(rawBody, req.headers.get("x-linkforge-signature"), secret);
```

### Google Apps Script (Google Sheets) quick recipe
1. Extensions → Apps Script → `doPost(e)`:
```js
function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  sheet.appendRow([new Date(), body.event || body.title || "event", JSON.stringify(body)]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
```
2. Deploy → New deployment → Web app → Execute as **Me** → Who has access **Anyone**.
3. Paste the `/exec` URL into a LinkForge webhook and click **Send test**.

Outbound requests use the SSRF-safe `safeFetch`: public targets only, DNS-pinned, bounded redirects and timeouts. Private/loopback targets are blocked.

---

## 🩺 Link Health Checker

Session-authenticated endpoint used by the dashboard's **Check Links** button.

```http
POST /api/links/health
Content-Type: application/json

{ "ids": ["link-uuid-1", "link-uuid-2"] }
```
`ids` is optional (max 100 UUID-ish strings). If omitted, all of the profile's links are considered. Only `http(s)` URLs are eligible; others are counted in `skipped`. At most **50** links are probed per call, with concurrency **4** and per-request timeout **6 s** (`HEAD`, retrying with `GET` on `403/405/501`). Rate limit: 10/window.

Response:
```json
{
  "checked": 2,
  "skipped": 0,
  "results": [
    { "id": "link-uuid-1", "url": "https://example.com", "status": "ok", "httpStatus": 200 },
    { "id": "link-uuid-2", "url": "https://example.com/old", "status": "redirect", "httpStatus": 301, "finalUrl": "https://example.com/new" }
  ]
}
```
`status` values: `ok` (2xx), `redirect` (3xx), `broken` (4xx/5xx), `timeout`, `blocked` (unsupported scheme or SSRF policy), `error` (other network failure). Hovering a badge shows `error` or `HTTP <code> → finalUrl`.

Pure logic lives in `src/lib/link-check.ts` and is unit-tested in `tests/link-health.test.ts` (no network required).

---

## 🗂️ Session API Route Map

Cookie-authenticated routes used by the dashboard (session required unless noted):

| Area | Routes |
|---|---|
| Auth | `/api/auth/[...all]`, `/api/auth/altcha` (GET/POST), `/api/auth/signup`, `/api/auth/login`, `/api/auth/forgot`, `/api/auth/reset`, `/api/auth/reset-2fa`, `/api/auth/verify-2fa`, `/api/auth/logout`, `/api/auth/logout-all` |
| Profile | `/api/profile` (GET/PATCH), `/api/profile/avatar`, `/api/profile/export`, `/api/profile/import`, `/api/profile/unlock` |
| Design | `/api/design` |
| Username | `/api/username/check` |
| Links | `/api/links` (GET/POST), `/api/links/{id}` (PATCH/DELETE), `/api/links/reorder`, `/api/links/scrape`, `/api/links/health` |
| Media & files | `/api/media` (GET), `/api/media/presign`, `/api/media/complete`, `/api/media/{id}`, `/api/storage/presign`, `/api/storage/presign-upload`, `/api/storage/cors`, `/api/storage/file`, `/api/storage/file/[...key]`, `/api/files`, `/api/files/save`, `/api/files/upload-request`, `/api/files/{id}/download`, `/api/files/{id}/{name}`, `/api/file/[...key]` (public range-streaming proxy) |
| Analytics | `/api/analytics` (GET), `/api/analytics/export` (GET), `/api/analytics/duckdb` (GET) |
| Blog | `/api/blog` (GET/POST), `/api/blog/{postSlug}` (GET/DELETE) |
| Audience | `/api/subscribe` (public POST), `/api/subscribers` (GET) |
| Store / kit | `/api/mediakit/inquiry` (public POST) |
| Developers | `/api/keys` (GET/POST), `/api/keys/{id}` (DELETE), `/api/webhooks` (GET/POST), `/api/webhooks/{id}` (PATCH/DELETE), `/api/webhooks/test` (POST) |
| Integrations | `/api/integrations/github`, `/api/integrations/feed`, `/api/integrations/import` |
| Account | `/api/account` |
| Ops | `/api/health` (public GET), `/api/db/migrate` (POST, protected) |

> Mutation routes enforce same-origin (`assertSameOrigin`) and per-route rate limits via `guardRateLimit`. Validate with `pnpm typecheck` and `pnpm test` after changes.

---

## 📤 Analytics Export (session API)

`GET /api/analytics/export?days=7|14|30|90&format=csv|csv.gz|gz|ndjson.gz|json.gz`

- `csv` (default): formula-safe CSV (`buildCsv` in `src/lib/csv.ts`).
- `csv.gz` / `gz`: gzip CSV attachment.
- `ndjson.gz` / `json.gz`: gzip newline-delimited JSON for DuckDB/BigQuery.
- Rate limit 10/window; max 50,000 rows.

---

## 🧾 Profile Export / Import (session API)

- `GET /api/profile/export` → JSON snapshot of profile settings/design and links (portable backup).
- `POST /api/profile/import` → validates with `importSchema` and restores; accepts an optional `design` block for forward compatibility with older exports.

---

## 📌 Notes

- All validation is enforced server-side with Zod; text/CSS fields are passed through multi-pass sanitizers (`sanitizeText`, `sanitizeCss`).
- URLs accept `http(s)`, `mailto:`, `tel:`, and `upi:`; anything else is rejected.
- `updatedAt`/`createdAt` timestamps are UTC; serialize/parse as ISO 8601.
- This document describes behavior verified by unit tests in `tests/api-v1.test.ts`, `tests/link-health.test.ts`, and existing suites. If your deployed version differs, check the corresponding route file under `src/app/api/`.
