# 🤝 Contributing to LinkForge

Thanks for helping improve LinkForge! This guide covers the local workflow, conventions, and checks expected before a PR.

---

## 1. Tooling

- **Package manager:** `pnpm` only (never `npm` or `yarn`). pnpm 12+ recommended.
- **Node.js:** 22+ (CI, Docker and `.nvmrc` use Node 26 LTS).
- **Docker (optional):** run `docker build -t linkforge:local .` to verify the container; releases publish to GHCR via `build.yml` (see [Docker Guide](docker.md)).
- **Git:** work on a feature branch from `main`, keep commits focused.

```bash
git clone https://github.com/SudhirDevOps1/LinkForge.git
cd LinkForge
pnpm install
cp .env.example .env
pnpm db:push
pnpm dev
```

> Note: the repository contains a legacy `package-lock.json`; do not regenerate or churn lockfiles in unrelated PRs. Install with `pnpm install` and avoid adding a new lockfile.

---

## 2. Project Conventions

### Code style
- TypeScript strict mode; no `any` unless unavoidable and justified.
- React: client components need `"use client"`; keep server logic out of client bundles.
- Path alias `@/` maps to `src/`.
- Comments/UI copy in this repo are bilingual (English + Hinglish) — match surrounding style.
- Tailwind CSS 4 utility classes; reuse existing UI primitives/components before creating new ones.
- Use lucide-react icons consistent with neighboring components.

### Validation & sanitization
- All request bodies go through Zod schemas in `src/lib/validations/index.ts`.
- Free-text fields that render anywhere in the UI pass through `sanitizeText()`; custom CSS must pass `sanitizeCss()`.
- URLs use `urlSchema` (`http(s)`, `mailto:`, `tel:`, `upi:` only). Outbound server-side fetches must use `safeFetch()` from `src/lib/outbound.ts` — never raw `fetch` on user-supplied URLs.
- Preserve multi-pass behavior in sanitizers and keep tests in `tests/sanitize.test.ts` green.

### API route pattern
```ts
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { someSchema } from "@/lib/validations";

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "area:action", 30);
  const { user, profile } = await requireUser();
  const input = parseOrThrow(someSchema, await req.json().catch(() => ({})));
  // ... scoped DB query ...
  return json({ ok: true });
});
```
- Always scope queries by the authenticated user/profile (`and(eq(table.id, id), eq(table.profileId, profile.id))`).
- v1 routes: use `guardV1`, return `v1CorsHeaders`/`g.headers` on every response, and add `OPTIONS = (req) => v1Options(req)`.

### Database changes
- Update both `src/db/schema.ts` (PostgreSQL) and `src/db/schema.sqlite.ts` (libSQL/D1).
- Add a non-destructive `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`-style entry to `src/db/auto-migrate.ts` for existing deployments.
- Keep analytics additions compatible with both dialects.
- Pure helpers shared by routes belong in `src/lib/` so they can be unit-tested without a DB.

### Components & features
- Add new features behind existing patterns: editors live in `src/components/`, pages under the appropriate route group.
- Update relevant docs in `docs/` when user-facing behavior or env vars change.

---

## 3. Tests & Quality Gates

Run before every commit/PR:

```bash
pnpm typecheck
pnpm test
pnpm lint
```

- `pnpm test` runs `vitest run` — 17 files / 229 tests currently, all pure unit tests (no database, no network). Keeping them deterministic and fast is a project goal.
- When adding pure logic (parsers, serializers, validators, batch helpers, sanitizers), add a matching test in `tests/`:
  - Prefer dependency injection (e.g. `checkLinkBatch(..., { check })`) instead of mocking network modules.
  - Test edge cases, invalid inputs, and idle/empty inputs.
- If you touch build/config (`next.config.ts`, CSP, Tailwind, route structure), also run `pnpm build` to verify.

### Test file map
| File | Area |
|---|---|
| `tests/security.test.ts` | crypto, validation, rate limits, slug safety, storage keys |
| `tests/sanitize.test.ts` | `sanitizeText` / `sanitizeCss` stored-XSS & CSS-injection |
| `tests/api-v1.test.ts` | v1 serializers, CORS resolution, link patch helpers |
| `tests/link-health.test.ts` | health status classification, URL eligibility, batch ordering/concurrency |
| `tests/media.test.ts` | media filename/type helpers |
| `tests/b2-storage.test.ts` | storage adapter helpers |
| `tests/duckdb-analytics.test.ts` | DuckDB analytics export helpers |
| `tests/patch-a/c/d/e/f.test.ts` | feature/regression unit suites |
| `tests/api-v1.test.ts` | see above |

---

## 4. Manual Smoke Check (recommended)

With a dev server and configured `.env`:
1. `GET /api/health` → healthy.
2. Sign up at `/signup`; claim a slug.
3. Add/edit/reorder a link in `/dashboard/links`; run **Check Links** on public URLs.
4. Create an API key in Settings; call `GET /api/v1/profile` with it.
5. Add a webhook and send a test event.
6. Visit `/<slug>` and check view/click analytics in `/dashboard/analytics`.

---

## 5. Commit & PR Checklist

- [ ] Changes are scoped and described clearly.
- [ ] `pnpm typecheck` passes.
- [ ] `pnpm test` passes (all suites green).
- [ ] `pnpm lint` passes (or pre-existing warnings only).
- [ ] New pure helpers have tests; existing tests not weakened.
- [ ] Security-sensitive changes keep `assertSameOrigin`, rate limits, ownership scoping, and `safeFetch`/sanitizers intact.
- [ ] Docs updated (`docs/usage.md`, `docs/api.md`, `docs/docker.md`, `README.md`, `.env.example`) when relevant.
- [ ] No secrets or personal data committed.
- [ ] PR description explains what changed, why, and how it was verified.

### Commit message style
LinkForge uses **Colorful Conventional Commits** — `<type>(<scope>): <emoji> <description>` (see [`COMMIT_CONVENTION.md`](../COMMIT_CONVENTION.md)), e.g.:
```text
feat(links): ✨ add link health checker and REST API v1 link CRUD
fix(security): 🐛 harden sanitizers and production CSP
docs(docker): 📚 add GHCR image and self-hosting guide
```

---

## 6. Reporting Issues

Include: what you did, expected vs actual behavior, relevant logs/error JSON, environment (OS, Node, pnpm version, DB/storage provider), and screenshots if UI-related. For security issues, avoid posting exploit details publicly; open a private report to the maintainer if possible.
