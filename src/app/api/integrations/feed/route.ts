// 🔍 /api/integrations/feed — oEmbed / RSS / public metadata inspector
import { z } from "zod";
import { ApiError, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { safeFetch } from "@/lib/outbound";
import { htmlToPlainText } from "@/lib/html-text";
import { PLATFORM_HOSTS, hostMatches, parseUrl } from "@/lib/url";

const querySchema = z.object({
  url: z.string().trim().url(),
  type: z.enum(["youtube", "spotify", "rss", "generic"]).optional().default("generic"),
});

export const GET = handle(async (req: Request) => {
  await guardRateLimit(req, "integrations:feed", 30);
  await requireUser();

  const reqUrl = new URL(req.url);
  const { url, type } = parseOrThrow(querySchema, {
    url: reqUrl.searchParams.get("url") ?? "",
    type: (reqUrl.searchParams.get("type") as any) ?? "generic",
  });

  const targetUrl = parseUrl(url);
  const hostname = targetUrl?.hostname.toLowerCase() ?? "";
  const pathname = targetUrl?.pathname.toLowerCase() ?? "";
  const isHost = (domains: readonly string[]) => hostMatches(hostname, domains);

  try {
    // 1. YouTube oEmbed
    if (type === "youtube" || isHost(PLATFORM_HOSTS.youtube)) {
      const res = await safeFetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, {
        timeoutMs: 6000,
      });
      if (res.ok) {
        const data = await res.json();
        return json({
          title: data.title,
          author: data.author_name,
          thumbnailUrl: data.thumbnail_url,
          url,
          type: "youtube",
        });
      }
    }

    // 2. Spotify oEmbed
    if (type === "spotify" || isHost(PLATFORM_HOSTS.spotify)) {
      const res = await safeFetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
        timeoutMs: 6000,
      });
      if (res.ok) {
        const data = await res.json();
        return json({
          title: data.title,
          thumbnailUrl: data.thumbnail_url,
          url,
          type: "spotify",
        });
      }
    }

    // 3. RSS / Substack / Medium feed
    if (
      type === "rss" ||
      isHost(PLATFORM_HOSTS.substack) ||
      isHost(PLATFORM_HOSTS.medium) ||
      pathname.endsWith("/feed") ||
      pathname.endsWith(".xml")
    ) {
      let feedUrl = url;
      if (targetUrl && isHost(PLATFORM_HOSTS.substack) && !pathname.includes("/feed")) {
        const feed = new URL(targetUrl.href);
        feed.pathname = `${feed.pathname.replace(/\/+$/, "")}/feed`;
        feedUrl = feed.href;
      }
      if (targetUrl && isHost(PLATFORM_HOSTS.medium) && !pathname.includes("/feed/")) {
        // e.g. medium.com/@username -> medium.com/feed/@username
        const pathPart = targetUrl.pathname.replace(/^\/+/, "");
        if (pathPart) feedUrl = `https://medium.com/feed/${pathPart}`;
      }

      const res = await safeFetch(feedUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) LinkForge/1.0" },
        timeoutMs: 8000,
        followSafeRedirects: true,
      });

      if (res.ok) {
        const text = await res.text();
        // Lightweight regex-based XML item parser (zero dependency)
        const items: Array<{ title: string; url: string; description: string; pubDate?: string }> = [];
        const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
        let match;
        while ((match = itemRegex.exec(text)) !== null && items.length < 15) {
          const itemXml = match[1];
          const titleMatch = /<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(itemXml);
          const linkMatch = /<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i.exec(itemXml);
          const descMatch = /<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i.exec(itemXml);
          const pubDateMatch = /<pubDate>([\s\S]*?)<\/pubDate>/i.exec(itemXml);

          const title = titleMatch ? htmlToPlainText(titleMatch[1]) : "";
          const itemUrl = linkMatch ? linkMatch[1].trim() : "";
          let desc = descMatch ? htmlToPlainText(descMatch[1]) : "";
          if (desc.length > 180) desc = desc.slice(0, 180) + "...";

          if (title && itemUrl) {
            items.push({
              title,
              url: itemUrl,
              description: desc,
              pubDate: pubDateMatch ? pubDateMatch[1].trim() : undefined,
            });
          }
        }

        if (items.length > 0) {
          return json({ items, feedUrl, type: "rss" });
        }
      }
    }

    // 4. Generic page metadata fallback
    const pageRes = await safeFetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 LinkForge-Bot/1.0" },
      timeoutMs: 6000,
      followSafeRedirects: true,
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
      const ogTitle = /<meta property="og:title" content="([^"]+)"/i.exec(html);
      const ogImage = /<meta property="og:image" content="([^"]+)"/i.exec(html);
      const ogDesc = /<meta property="og:description" content="([^"]+)"/i.exec(html);

      return json({
        title: ogTitle?.[1] || titleMatch?.[1] || url,
        description: ogDesc?.[1] || "",
        thumbnailUrl: ogImage?.[1] || null,
        url,
        type: "generic",
      });
    }

    return json({ url, title: url, type: "generic" });
  } catch (err) {
    return json({ url, title: url, error: (err as Error).message });
  }
});
