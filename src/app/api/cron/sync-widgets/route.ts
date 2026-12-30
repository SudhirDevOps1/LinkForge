// 🔄 GET/POST /api/cron/sync-widgets — Auto-Sync Opted-In Dynamic Link Cards
// Supports: GitHub repo stars badge, YouTube RSS latest video, generic RSS/Atom feed.
// Guarded by Bearer CRON_SECRET.
import { eq, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { links } from "@/db/schema";
import { safeFetch } from "@/lib/outbound";
import { extractLatestRssItem, type SyncConfig } from "@/lib/scraper";

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

async function runSync(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") ?? "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await autoMigrate();
  const candidates = await db
    .select()
    .from(links)
    .where(isNotNull(links.syncConfig))
    .limit(50);

  const now = Date.now();
  let updated = 0;
  let skipped = 0;

  for (const row of candidates) {
    const cfg = (typeof row.syncConfig === "string"
      ? JSON.parse(row.syncConfig)
      : row.syncConfig) as SyncConfig | null;
    if (!cfg || !cfg.kind || !cfg.sourceUrl) {
      skipped++;
      continue;
    }
    const intervalMs = Math.max(1, cfg.intervalHours ?? 12) * 3_600_000;
    const lastMs = cfg.lastSyncedAt ? new Date(cfg.lastSyncedAt).getTime() : 0;
    if (now - lastMs < intervalMs) {
      skipped++;
      continue;
    }

    try {
      const nextCfg: SyncConfig = { ...cfg, lastSyncedAt: new Date(now).toISOString() };
      if (cfg.kind === "github_repo") {
        const res = await safeFetch(cfg.sourceUrl, {
          headers: { Accept: "application/vnd.github+json", "User-Agent": "LinkForge-Sync/1.0" },
          timeoutMs: 6_000,
        });
        if (res.ok) {
          const repo = (await res.json()) as { stargazers_count?: number; description?: string };
          const stars = typeof repo.stargazers_count === "number" ? repo.stargazers_count : null;
          await db
            .update(links)
            .set({
              badge: stars !== null ? `⭐ ${formatCompact(stars)}` : row.badge,
              description: repo.description ? repo.description.slice(0, 200) : row.description,
              syncConfig: nextCfg,
              updatedAt: new Date(),
            })
            .where(eq(links.id, row.id));
          updated++;
        }
      } else {
        // youtube_rss | rss
        const res = await safeFetch(cfg.sourceUrl, {
          headers: { Accept: "application/atom+xml,application/rss+xml,text/xml" },
          followSafeRedirects: true,
          maxRedirects: 2,
          timeoutMs: 6_000,
        });
        if (res.ok) {
          const xml = await res.text();
          const latest = extractLatestRssItem(xml);
          if (latest) {
            await db
              .update(links)
              .set({
                title: latest.title,
                url: latest.url,
                thumbnailUrl: latest.thumbnailUrl ?? row.thumbnailUrl,
                syncConfig: nextCfg,
                updatedAt: new Date(),
              })
              .where(eq(links.id, row.id));
            updated++;
          }
        }
      }
    } catch {
      skipped++;
    }
  }

  return NextResponse.json({
    ok: true,
    checked: candidates.length,
    updated,
    skipped,
  });
}

export const GET = runSync;
export const POST = runSync;
