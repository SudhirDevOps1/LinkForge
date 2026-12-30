// 📥 POST /api/links/bio-import — 1-Click Public Bio Importer (24h cached)
// Supports Linktree, Bento, Beacons, Carrd, and generic public bio pages.
import { eq, gt, and } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { scrapeCache } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { safeFetch } from "@/lib/outbound";
import {
  extractBioPageLinks,
  hashScrapeUrl,
  SCRAPE_CACHE_TTL_MS,
  type BioImportLink,
} from "@/lib/scraper";

const bodySchema = z.object({
  url: z
    .string()
    .trim()
    .url()
    .max(2048)
    .refine((v) => v.startsWith("https://") || v.startsWith("http://"), "Use http(s) URL"),
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "links:bio-import", 10);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const { url } = parseOrThrow(bodySchema, await req.json().catch(() => ({})));
  const cacheKey = hashScrapeUrl(`bio::${url}`);

  // 24h cache lookup
  try {
    const [hit] = await db
      .select()
      .from(scrapeCache)
      .where(and(eq(scrapeCache.urlHash, cacheKey), gt(scrapeCache.expiresAt, new Date())))
      .limit(1);
    if (hit && hit.payload) {
      const cached = hit.payload as { source: string; links: BioImportLink[] };
      return json({ ...cached, cached: true });
    }
  } catch {
    // non-fatal cache miss
  }

  const res = await safeFetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; LinkForge-Bot/1.0; +https://linkforge.dev)",
      Accept: "text/html,application/xhtml+xml",
    },
    followSafeRedirects: true,
    maxRedirects: 2,
    timeoutMs: 7_000,
  });

  if (!res.ok) {
    throw new ApiError(502, `Could not fetch bio page (HTTP ${res.status})`);
  }

  const html = await res.text();
  const extracted = extractBioPageLinks(html, url, 50);

  // Store 24h cache (upsert best-effort)
  const expiresAt = new Date(Date.now() + SCRAPE_CACHE_TTL_MS);
  try {
    await db
      .insert(scrapeCache)
      .values({
        urlHash: cacheKey,
        url,
        payload: extracted,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: scrapeCache.urlHash,
        set: { payload: extracted, expiresAt },
      });
  } catch {
    // non-fatal cache write failure
  }

  return json({ ...extracted, cached: false });
});
