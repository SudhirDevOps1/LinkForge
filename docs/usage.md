# 🧑‍💻 LinkForge Usage Guide

A complete walkthrough of everything you can do with LinkForge — from creating your account to publishing your page, reading analytics, and automating with API keys and webhooks.

---

## 1. First Run (Self-Hosted / Local)

1. **Install:** `pnpm install`
2. **Configure:** `cp .env.example .env` and fill in the minimum keys (database URL, `AUTH_SECRET`, `BETTER_AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, storage settings). See [`.env.example`](../.env.example) and [Database](database.md) / [Storage](storage.md).
3. **Prepare database:** `pnpm db:push` (Postgres), `pnpm db:push:turso` (Turso), or `pnpm db:push:d1` (D1).
4. **Start:** `pnpm dev` and open `http://localhost:3000`.
5. **Verify:** `GET /api/health` should return `{ ok: true }`-style health JSON with database status.

> Tip: optionally run `pnpm test` before starting to confirm the unit suite is green (229 tests, no DB needed).

> 🐳 Prefer Docker? Every release publishes `ghcr.io/sudhirdevops1/linkforge`; copy `.env.docker.example` to `.env` and run `docker compose pull app && docker compose --profile postgres up -d`. Full guide: [Docker & Self-Hosting](docker.md).

---

## 2. Account & Authentication

- **Sign up:** `/signup` — enter name, email, password (min 8 chars, at least one letter and one number). If ALTCHA is enabled, the browser solves a transparent proof-of-work challenge automatically.
- **Log in:** `/login`.
- **Forgot / reset password:** `/forgot-password` → reset link/token; users with 2FA can use `/api/auth/reset-2fa` recovery flow.
- **Passkeys (WebAuthn):** In `Dashboard → Settings`, register Touch ID / Face ID / Windows Hello / YubiKey. Passkeys appear in the auth section (`/api/auth/[...all]`).
- **TOTP 2FA:** Enable in Settings; scan the QR with any authenticator app, save the 10 recovery codes, then verify with `/api/auth/verify-2fa`.
- **Logout everywhere:** `/api/auth/logout-all` revokes all active sessions.
- **Email OTP / providers:** Optional phone OTP and external auth providers (`AUTH_PROVIDER`) are documented in [auth.md](auth.md).

---

## 3. Dashboard Tour

| Route | What you do there |
|---|---|
| `/dashboard` | Overview: profile link, quick stats, setup shortcuts |
| `/dashboard/links` | Add/edit/order links, run health check, OG fetch, QR, duplicate |
| `/dashboard/appearance` | Theme, colors, layout, avatar, icon style, SEO, custom CSS, pixels |
| `/dashboard/media` | Upload & manage images/files, copy URLs, reuse in links/blog |
| `/dashboard/analytics` | Views/clicks charts, device/country breakdowns, rollups, exports, DuckDB |
| `/dashboard/blog` | Write and publish markdown posts to object storage |
| `/dashboard/store` | Products, courses, mentorship, UPI payments setup |
| `/dashboard/subscribers` | View newsletter subscribers collected from your page |
| `/dashboard/integrations` | GitHub, RSS/Atom feed import, profile import/export |
| `/dashboard/settings` | Profile settings, privacy, API keys, webhooks, 2FA/passkeys, account |

---

## 4. Link Editor (`/dashboard/links`)

### Adding a link
Click **Add Link** and fill:
- **Title** (required, max 120 chars, sanitized), **URL** (`http(s)://`, `mailto:`, `tel:`, or `upi:`), **Description** (max 200 chars).
- **Type** — pick one of 29 types for matching icons/embeds:
  `link`, `file`, `video`, `audio`, `image`, `pdf`, `markdown`, `youtube`, `spotify`, `course`, `playlist`, `product`, `lead_magnet`, `countdown`, `contact`, `cal`, `substack`, `discord`, `telegram`, `twitch`, `x`, `instagram`, `tiktok`, `github`, `embed`, `whatsapp`, `upi`, `phone`, `email`.
- **Bento size** — `standard`, `wide`, `tall`, `feature` (visible when layout is Bento).
- **Thumbnail** — paste an image URL or upload through Media; click the thumbnail in the list to open the lightbox.
- **Badge** (max 40 chars) and **Spotlight** to highlight a card.
- **Scheduling** — optional `scheduledAt` (appears after) and `expiresAt` (hides after). Clear the field to remove the date; invalid dates become empty.
- **Pin** — keeps the link at the top regardless of drag order.

### Organizing & managing
- **Drag-and-drop** rows to reorder (persisted via `/api/links/reorder`).
- **Search / filters** at the top to find links quickly by title, URL, or type.
- **Toggle** each link active/inactive; **duplicate** to clone; **delete** with confirmation.
- **QR code** per link (download/scan) — useful for events, print, and UPI links.
- **Phone preview** panel reflects the public page live.
- **Fetch OG** button on a link fetches title/description/image from the URL using the SSRF-safe scraper (`/api/links/scrape`).

### 🩺 Link Health Checker (new)
Click **Check Links** in the links toolbar:
- Probes up to **50** web links (`http://`/`https://` only; `mailto:`, `tel:`, `upi:` are skipped).
- Uses `HEAD` first and falls back to `GET` on 405/501/403; bounded at **4 concurrent probes** and **6 s timeout**.
- Protected by the same SSRF policy as webhooks/OG scraping: public targets only, DNS-pinned, private/loopback IPs blocked, up to 4 safe redirects.
- Each link row shows a status badge:
  - **Healthy** — 2xx response
  - **Redirects** — 3xx response (hover for final URL)
  - **Broken (404/410/5xx)** — 4xx/5xx response
  - **Timeout** / **Blocked** / **Unreachable** — network/Safety issues
- Rate-limited to 10 checks per window per user; editing a link clears its stale health badge.
- API equivalent: `POST /api/links/health` with body `{ "ids": ["..."] }` (optional; omit for all) — see [API Reference](api.md#link-health-checker).

### Quick generators
- **UPI payment** generator creates a `upi://pay?...` link from your UPI ID, name, amount, and note; set your UPI ID in profile settings to reuse it.
- **WhatsApp** helper builds `wa.me` links with a prefilled message.
- **Lead magnet** card captures emails before revealing the URL.
- **Countdown** card shows a live timer to your launch/event date.
- **Contact / Cal** cards collect inquiries or link to Calendly/Cal.com.

---

## 5. Appearance & Profile

At `/dashboard/appearance` (and `/api/profile`, `/api/design`):
- **Theme & layout** — vertical list vs Bento grid, color themes, accent colors, background (solid hex or `linear-gradient(...)`/`radial-gradient(...)`), typography, icon size/style, rounded corners.
- **Avatar** — upload via Media/avatar endpoint.
- **Profile fields** — display name, bio, slug (reserved slugs are blocked), SEO title/description, favicon/meta pixels (Meta, TikTok, GA IDs), announcement bar.
- **Custom CSS** — max 4000 chars, passed through `sanitizeCss()` (strips `@import`, `expression()`, `javascript:`, `behavior`, `-moz-binding`, `data:text/html`, `</style`).
- **Privacy** — publish/unpublish profile, password-protect profile (`profilePassword`), `noIndex`, hide public stats.
- **Custom domain** — configure a host to render your page via the `_domain` route.

Changes save with optimistic UI toasts; the public page at `/<slug>` revalidates immediately.

---

## 6. Media Manager (`/dashboard/media`)

- Upload images, PDFs, documents, audio, and video through the presigned upload flow:
  1. Browser requests a ticket (`/api/media/presign` or `/api/storage/presign-upload`).
  2. Browser uploads directly to storage (`PUT` to presigned URL, or local upload endpoint).
  3. Server validates the file's magic bytes and commits the record (`/api/media/complete`).
- Files are served through the streaming proxy `/api/file/[...key]` with HTTP Range support (206) and immutable caching; content is decrypted on the fly when `FILE_ENCRYPTION_KEY`/private storage is enabled.
- Copy a file's URL to reuse it in link thumbnails, blog covers, or store products.
- Storage provider is chosen by env (`local`, `b2`, `r2`, `s3`, `minio`, `vercel-blob`) — see [storage.md](storage.md) and [media.md](media.md).
- `pnpm cleanup:uploads` removes orphaned local files from `UPLOAD_DIR`.

---

## 7. Analytics (`/dashboard/analytics`)

- **Views & clicks** are recorded server-side on public page visits and link clicks. No cookies are used; visitor IPs are salted-hashed with `AUTH_SECRET` and never stored raw.
- **Summary** — totals, daily trend, top links, device/browser/OS, country, and referrer breakdowns. Data comes from `/api/analytics` and daily rollups (`analytics_rollups`) to keep the database small.
- **Range** — switch between 7 / 30 / 90 days (export supports 7/14/30/90).
- **DuckDB OLAP view** — runs in-browser DuckDB (WASM) against batches from `/api/analytics/duckdb` for ad-hoc SQL. Production CSP allows `'wasm-unsafe-eval'` for this; no CDN.
- **Export** (`/api/analytics/export`):
  - `?format=csv` (default; formula-safe CSV via `src/lib/csv.ts`)
  - `?format=csv.gz` or `?format=gz`
  - `?format=ndjson.gz` or `?format=json.gz` (for DuckDB/BigQuery)
  - `?days=30` (7 | 14 | 30 | 90)
- **Retention** — raw events older than `ANALYTICS_RETENTION_DAYS` (default 30) are pruned and summarized into rollups.
- **Limit** — export caps at 50,000 rows per request.

---

## 8. Blog Studio (`/dashboard/blog`)

- Create, edit, and publish markdown articles from the dashboard.
- Posts and manifests are stored in your object storage bucket under `blogs/${slug}/`; no blog tables are needed in the database.
- Add cover images (uploaded via Media), tags, and titles; reading time is calculated automatically.
- Public pages: `/<slug>/blog` (list) and `/<slug>/blog/<postSlug>` (post). Lists/posts use `no-store` caching so published changes appear immediately.
- Dual-manifest auto-healing keeps profile-slug and internal-ID manifests in sync for legacy data. More in [daily-blog-b2.md](daily-blog-b2.md).

---

## 9. Creator Store & Monetization (`/dashboard/store`)

- **Products & downloads** — add digital products with prices, descriptions, and delivery links/files.
- **Courses & playlists** — group lessons with chapter breakdowns, durations, and preview labels.
- **1:1 Mentorship** — create booking blocks with duration and meeting link (Cal.com, Calendly, Google Meet).
- **Payments (0% commission)** — set your UPI ID once; UPI buttons generate `upi://pay` links/QR codes for Google Pay, PhonePe, and Paytm. Global tip jar links (Stripe, PayPal, Buy Me a Coffee) are just standard links.
- **Media Kit inquiries** — `/<slug>/mediakit` displays your kit and posts inquiries via `/api/mediakit/inquiry` (also triggers inquiry webhooks).
- Details: [superprofile-monetization.md](superprofile-monetization.md).

---

## 10. Subscribers

- Visitors can subscribe from newsletter blocks on your public page (`POST /api/subscribe`) with double-consent-style validation and ALTCHA when enabled.
- View, search, and export subscribers at `/dashboard/subscribers`; subscriber emails are stored encrypted when `DB_ENCRYPTION_KEY` is configured.
- New subscribers trigger `subscribe` webhooks (if configured).

---

## 11. API Keys (`/dashboard/settings` → API Keys)

1. Open **Settings → API Keys**, enter a name (e.g. `portfolio-sync`), and click create.
2. Copy the **raw key** (`lfk_...`, 52 chars) immediately — it is shown only once.
3. The server stores only the SHA-256 hash + a short prefix; the list shows name, prefix, created/last-used timestamps, and revocation state.
4. Use it as `Authorization: Bearer lfk_...` against `/api/v1/*`.
5. Revoke anytime (`DELETE /api/keys/[id]` soft-revokes via `revokedAt`).

Limits: 60 requests/min per key by default (30/min for `/api/v1/analytics`). Responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`; 429 responses include `Retry-After`. See [API Reference](api.md).

---

## 12. Webhooks (`/dashboard/settings` → Webhooks)

1. Add a webhook URL (`http://` or `https://`) and select events: `click`, `view`, `subscribe`, `inquiry` (defaults: `click`, `subscribe`, `inquiry`).
2. Each webhook gets a secret; every delivery includes:
   - `X-LinkForge-Signature: <hmac-sha256-hex>` — HMAC of the raw request body using the webhook secret
   - `X-LinkForge-Event: <event>`
3. Click **Send test** to dispatch a `test` event via `/api/webhooks/test` (rate-limited 10/window) and verify connectivity.
4. Payloads auto-adapt to known targets:
   - **Discord / Slack / Stoat (Revolt)** — formatted messages/embeds (`stoat.chat/webhooks/...` is normalized to `api.stoat.chat/webhooks/...`).
   - **Google Apps Script / Google Sheets** — compatible JSON; deploy the script with access set to **Anyone**.
   - **Custom** — generic `{ event, timestamp, data }` JSON.
5. Outbound calls use `safeFetch` (SSRF protection, HTTPS/HTTP public targets only, timeouts, bounded redirects).

Signature verification example and payload shapes: [API Reference → Webhooks](api.md#-webhooks).

---

## 13. Integrations & Import/Export

- **Profile export/import** — `GET /api/profile/export` returns a JSON snapshot (profile design/settings + links). `POST /api/profile/import` restores it; keep `design` for forward compatibility. Optional password/encryption unlock flows are available via `/api/profile/unlock`.
- **GitHub integration** — connect/sync projects via `/api/integrations/github`.
- **RSS/Atom feed import** — import links/posts from a feed via `/api/integrations/feed` and `/api/integrations/import`.
- **Integrations hub** — `/dashboard/integrations` shows available connectors and feeds.

---

## 14. Public Pages

| URL | Description |
|---|---|
| `/<slug>` | Public bio/Bento page: avatar, bio, links (respecting schedule/expiry/pin/active), embeds, newsletter form, analytics tracking, password gate if set |
| `/<slug>/blog` | Blog post list |
| `/<slug>/blog/<postSlug>` | Single markdown post |
| `/<slug>/mediakit` | Media kit & inquiry form |
| `/_domain` | Host-based routing for custom domains |
| `/r/...` | Short/redirect helpers used by tracked link clicks |
| `/docs` | Interactive web documentation tabs |
| `/privacy`, `/terms` | Legal pages |
| `/robots.txt`, `/sitemap.xml` | SEO routes |

Tips for your public page:
- Use **Schedule** to prep launches: create links now, set `scheduledAt` for launch time.
- Use **Spotlight/Badge** to draw attention to your newest product.
- Use **Bento** layout with `feature`/`tall` cards for a portfolio-style page.
- Pin your most important link (e.g. store or booking) so it always sits on top.

---

## 15. Keyboard & UI Tips

- Link list supports search + type/status filters; use the phone preview toggle to check mobile rendering.
- Toasts (via `sonner`) confirm every mutation and surface API errors.
- Rate-limit messages include retry seconds; wait for the countdown before retrying.
- Dark mode and responsive layouts are built in; the public page adapts from mobile to desktop glass framing.

---

## 16. Backup & Maintenance

- Back up the database regularly (Neon/Supabase point-in-time restore, `pg_dump`, or Turso backups).
- Keep object storage versioning/backups enabled for media and blog files.
- Set `ANALYTICS_RETENTION_DAYS` according to your privacy policy.
- Periodically review **Settings → API Keys** and **Webhooks**, revoking unused ones.
- Monitor `GET /api/health` from your uptime checker.
- See [production.md](production.md) for the full operational checklist.

---

## 17. Common Questions

**Why is a link not showing on my public page?**
Check: link is active, `scheduledAt` has passed, `expiresAt` has not passed, profile is published, and if password protection is on, unlock the profile first.

**Why does a link show "Blocked" in Check Links?**
The URL targets a private/internal address, non-HTTP scheme, or fails outbound safety policy (SSRF protection). Only public web URLs are probed.

**Where is my API key?**
Only the create response shows `rawKey`. If lost, revoke the key and create a new one.

**Where do uploads go?**
According to `STORAGE_PROVIDER` (`local` → `UPLOAD_DIR`, others → configured bucket). See [storage.md](storage.md).

**Something failed — where to look?**
API responses are JSON with an `error` field matching a toast message; check server logs, then [troubleshooting.md](troubleshooting.md).
