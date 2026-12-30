// 🕸️ POST /api/links/bulk-scrape — Batch URL Scraper (max 20 URLs, 24h cached)
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { scrapeCache } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { safeFetch } from "@/lib/outbound";
import {
  extractOpenGraphMeta,
  hashScrapeUrl,
  SCRAPE_CACHE_TTL_MS,
  scrapeBatch,
  type ScrapedPageMeta,
} from "@/lib/scraper";

const bodySchema = z.object({
  urls: z
    .array(
      z
        .string()
        .trim()
        .url()
        .max(2048)
        .refine((v) => v.startsWith("https://") || v.startsWith("http://"), "Use http(s) URL"),
    )
    .min(1)
    .max(20),
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "links:bulk-scrape", 10);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const { urls } = parseOrThrow(bodySchema, await req.json().catch(() => ({})));
  const uniqueUrls = [...new Set(urls)];

  const results = await scrapeBatch<ScrapedPageMeta & { cached: boolean }>(
    uniqueUrls,
    async (targetUrl) => {
      const cacheKey = hashScrapeUrl(`meta::${targetUrl}`);
      try {
        const [hit] = await db
          .select()
          .from(scrapeCache)
          .where(and(eq(scrapeCache.urlHash, cacheKey), gt(scrapeCache.expiresAt, new Date())))
          .limit(1);
        if (hit?.payload) {
          return { ...(hit.payload as ScrapedPageMeta), cached: true };
        }
      } catch {
        // cache miss
      }

      const res = await safeFetch(targetUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; LinkForge-Bot/1.0; +https://linkforge.dev)",
          Accept: "text/html,application/xhtml+xml",
        },
        followSafeRedirects: true,
        maxRedirects: 2,
        timeoutMs: 6_000,
      });

      const host = new URL(targetUrl).hostname.replace(/^www\./, "");
      if (!res.ok) {
        return {
          title: host,
          description: "",
          thumbnailUrl: null,
          siteName: host,
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
          price: null,
          currency: null,
          cached: false,
        };
      }

      const html = await res.text();
      const meta = extractOpenGraphMeta(html, targetUrl);
      const expiresAt = new Date(Date.now() + SCRAPE_CACHE_TTL_MS);

      try {
        await db
          .insert(scrapeCache)
          .values({ urlHash: cacheKey, url: targetUrl, payload: meta, expiresAt })
          .onConflictDoUpdate({
            target: scrapeCache.urlHash,
            set: { payload: meta, expiresAt },
          });
      } catch {
        // non-fatal
      }

      return { ...meta, cached: false };
    },
    { concurrency: 4 },
  );

  return json({ results });
});
