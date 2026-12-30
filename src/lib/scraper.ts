// =============================================================================
// 🕸️ Smart Scraper & Bio Importer Helpers (Pure, zero DB imports)
// -----------------------------------------------------------------------------
// - Public HTML OpenGraph / Twitter Card / Favicon extractor
// - Product metadata extractor (price & currency via meta / JSON-LD Offer)
// - Public Bio Page link extractor (Linktree __NEXT_DATA__ + generic anchors)
// - Latest RSS / Atom / YouTube feed item extractor
// - Deterministic URL hash for 24h scrape cache
// - Bounded-concurrency batch scraper
// =============================================================================
import { createHash } from "node:crypto";

export const SCRAPE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface ScrapedPageMeta {
  title: string;
  description: string;
  thumbnailUrl: string | null;
  siteName: string;
  favicon: string;
  price?: string | null;
  currency?: string | null;
}

export interface BioImportLink {
  title: string;
  url: string;
  thumbnailUrl?: string | null;
  description?: string;
}

export interface FeedLatestItem {
  title: string;
  url: string;
  thumbnailUrl?: string | null;
  publishedAt?: string;
}

export interface SyncConfig {
  kind: "youtube_rss" | "github_repo" | "rss";
  sourceUrl: string;
  intervalHours: number;
  lastSyncedAt?: string;
}

export function normalizeScrapeUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  parsed.hash = "";
  return parsed.toString();
}

export function hashScrapeUrl(rawUrl: string): string {
  const normalized = (() => {
    try {
      return normalizeScrapeUrl(rawUrl);
    } catch {
      return rawUrl.trim().toLowerCase();
    }
  })();
  return createHash("sha256").update(normalized).digest("hex");
}

const ENTITY_MAP: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&#x2F;": "/",
  "&mdash;": "—",
  "&ndash;": "–",
  "&nbsp;": " ",
};

function decodeEntities(str: string): string {
  return str
    .replace(/&(?:amp|lt|gt|quot|#39|#x27|#x2F|mdash|ndash|nbsp);/gi, (ent) => {
      const lower = ent.toLowerCase();
      return ENTITY_MAP[lower] ?? ENTITY_MAP[ent] ?? ent;
    })
    .trim();
}

function stripHtmlTags(str: string): string {
  let out = str;
  for (let i = 0; i < 6; i++) {
    const next = out.replace(/<[^>]*>/g, " ");
    if (next === out) break;
    out = next;
  }
  return out.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
}

function safeResolveHttpUrl(raw: string | null | undefined, baseUrl: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /^(?:javascript|data|vbscript):/i.test(trimmed)) return null;
  try {
    const u = new URL(trimmed, baseUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

function metaContent(html: string, names: string[]): string | undefined {
  for (const name of names) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const r1 = new RegExp(`<meta\\s+[^>]*?(?:property|name)=["']${esc}["'][^>]*?content=["']([^"']+)["']`, "i");
    const r2 = new RegExp(`<meta\\s+[^>]*?content=["']([^"']+)["'][^>]*?(?:property|name)=["']${esc}["']`, "i");
    const match = r1.exec(html)?.[1] || r2.exec(html)?.[1];
    if (match) return decodeEntities(match);
  }
  return undefined;
}

export function extractOpenGraphMeta(html: string, baseUrl: string): ScrapedPageMeta {
  const host = (() => {
    try {
      return new URL(baseUrl).hostname.replace(/^www\./, "");
    } catch {
      return "website";
    }
  })();

  const rawTitle =
    metaContent(html, ["og:title", "twitter:title"]) ||
    decodeEntities(/<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1] ?? "");
  const rawDesc = metaContent(html, ["og:description", "twitter:description", "description"]) ?? "";
  const rawImage =
    metaContent(html, ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"]) ||
    /<link\s+[^>]*rel=["']image_src["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1];
  const rawSite = metaContent(html, ["og:site_name"]) || host;
  const rawIcon =
    /<link\s+[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1] ||
    /<link\s+[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1];

  const product = extractProductMeta(html);

  return {
    title: (rawTitle || host).slice(0, 120),
    description: rawDesc.slice(0, 200),
    thumbnailUrl: safeResolveHttpUrl(rawImage, baseUrl),
    siteName: rawSite.slice(0, 80),
    favicon: safeResolveHttpUrl(rawIcon, baseUrl) || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
    price: product.price,
    currency: product.currency,
  };
}

/** Extracts public product price & currency from OG meta or JSON-LD Offer. */
export function extractProductMeta(html: string): { price: string | null; currency: string | null } {
  const metaPrice = metaContent(html, [
    "product:price:amount",
    "og:price:amount",
    "twitter:data1",
  ]);
  const metaCurrency = metaContent(html, [
    "product:price:currency",
    "og:price:currency",
  ]);

  if (metaPrice && /^\d+(?:[.,]\d{1,2})?$/.test(metaPrice.replace(/[^0-9.,]/g, ""))) {
    const cleanNum = metaPrice.replace(/[^0-9.,]/g, "");
    return {
      price: cleanNum || null,
      currency: metaCurrency?.toUpperCase().slice(0, 6) || null,
    };
  }

  // Fallback: JSON-LD Offer block
  const jsonLdRe = /<script\s+[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = jsonLdRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const candidates = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of candidates) {
        const offers = item?.offers;
        const offer = Array.isArray(offers) ? offers[0] : offers;
        if (offer && offer.price !== undefined && offer.price !== null) {
          return {
            price: String(offer.price).trim().slice(0, 20),
            currency: offer.priceCurrency ? String(offer.priceCurrency).toUpperCase().slice(0, 6) : null,
          };
        }
      }
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }

  return { price: null, currency: null };
}

/**
 * Extracts public profile links from Linktree (`__NEXT_DATA__`), Beacons, Bento,
 * Carrd, or generic bio pages. Rejects unsafe protocols and deduplicates URLs.
 */
export function extractBioPageLinks(html: string, sourceUrl: string, limit = 50): {
  source: string;
  links: BioImportLink[];
} {
  let sourceHost = "bio-page";
  try {
    sourceHost = new URL(sourceUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    // ignore
  }

  const seen = new Set<string>();
  const out: BioImportLink[] = [];

  const pushLink = (title: string | undefined, rawUrl: string | undefined, thumb?: string | null) => {
    if (out.length >= limit) return;
    const safeUrl = safeResolveHttpUrl(rawUrl, sourceUrl);
    if (!safeUrl) return;
    const key = safeUrl.toLowerCase();
    if (seen.has(key)) return;
    // Skip links pointing back to the same bio page root
    try {
      const u = new URL(safeUrl);
      if (u.hostname.toLowerCase().replace(/^www\./, "") === sourceHost && u.pathname.length <= 1) {
        return;
      }
    } catch {
      return;
    }
    const cleanTitle = decodeEntities(stripHtmlTags(title ?? "")).slice(0, 120);
    if (!cleanTitle) return;
    seen.add(key);
    out.push({
      title: cleanTitle,
      url: safeUrl,
      thumbnailUrl: thumb ? safeResolveHttpUrl(thumb, sourceUrl) : null,
    });
  };

  // 1. Linktree __NEXT_DATA__ structured links
  const nextDataMatch = /<script\s+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (nextDataMatch) {
    try {
      const data = JSON.parse(nextDataMatch[1]);
      const linksArr = data?.props?.pageProps?.links;
      if (Array.isArray(linksArr)) {
        for (const item of linksArr) {
          if (item && typeof item === "object") {
            pushLink(item.title, item.url, item.thumbnail ?? null);
          }
        }
      }
    } catch {
      // fall through to anchor extraction
    }
  }

  // 2. Generic external anchor extraction (Beacons / Bento / Carrd / personal sites)
  if (out.length === 0) {
    const anchorRe = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = anchorRe.exec(html)) !== null && out.length < limit) {
      const href = m[1];
      const text = decodeEntities(stripHtmlTags(m[2]));
      if (!text || text.length < 2) continue;
      try {
        const u = new URL(href, sourceUrl);
        if (u.hostname.toLowerCase().replace(/^www\./, "") === sourceHost) continue;
      } catch {
        continue;
      }
      pushLink(text, href);
    }
  }

  return { source: sourceHost, links: out };
}

/** Extracts the newest entry from an RSS 2.0 or Atom / YouTube XML feed. */
export function extractLatestRssItem(xml: string): FeedLatestItem | null {
  // Atom / YouTube feed (<entry>)
  const entryMatch = /<entry\b[^>]*>([\s\S]*?)<\/entry>/i.exec(xml);
  if (entryMatch) {
    const block = entryMatch[1];
    const title = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "") ?? "");
    const link =
      /<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i.exec(block)?.[1] ||
      /<id>([^<]+)<\/id>/i.exec(block)?.[1];
    const thumb = /<media:thumbnail[^>]*url=["']([^"']+)["']/i.exec(block)?.[1] ?? null;
    const pub = /<published>([^<]+)<\/published>/i.exec(block)?.[1] || /<updated>([^<]+)<\/updated>/i.exec(block)?.[1];
    if (title && link && /^https?:\/\//i.test(link)) {
      return { title: title.slice(0, 120), url: link.trim(), thumbnailUrl: thumb, publishedAt: pub };
    }
  }

  // RSS 2.0 (<item>)
  const itemMatch = /<item\b[^>]*>([\s\S]*?)<\/item>/i.exec(xml);
  if (itemMatch) {
    const block = itemMatch[1];
    const title = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "") ?? "");
    const link = /<link[^>]*>([\s\S]*?)<\/link>/i.exec(block)?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "").trim();
    const pub = /<pubDate>([^<]+)<\/pubDate>/i.exec(block)?.[1];
    if (title && link && /^https?:\/\//i.test(link)) {
      return { title: title.slice(0, 120), url: link, publishedAt: pub };
    }
  }

  return null;
}

/** Runs an async scraper across a list of URLs with bounded concurrency & fault isolation. */
export async function scrapeBatch<T>(
  urls: string[],
  worker: (url: string) => Promise<T>,
  opts?: { concurrency?: number },
): Promise<Array<{ url: string; ok: boolean; data?: T; error?: string }>> {
  const concurrency = Math.max(1, Math.min(opts?.concurrency ?? 4, 8));
  const results: Array<{ url: string; ok: boolean; data?: T; error?: string }> = new Array(urls.length);
  let cursor = 0;

  async function runWorker() {
    while (cursor < urls.length) {
      const idx = cursor++;
      const url = urls[idx];
      try {
        const data = await worker(url);
        results[idx] = { url, ok: true, data };
      } catch (err) {
        results[idx] = { url, ok: false, error: (err as Error).message || "Scrape failed" };
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, runWorker));
  return results;
}
