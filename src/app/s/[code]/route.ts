// =============================================================================
// 🔗 GET /s/[code] — Smart Short Link Redirector (Dub.co-style)
// -----------------------------------------------------------------------------
// - Resolves shortCode → active, non-expired link
// - Evaluates Device Targeting → Geo-Targeting → Weighted A/B Testing
// - Logs privacy-first click event (bot-filtered) + UTM params + variant
// - Uses 307 Temporary Redirect + no-store so targeting never goes stale
// =============================================================================
import { eq } from "drizzle-orm";
import { after, NextResponse } from "next/server";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { links, profiles } from "@/db/schema";
import { trackEvent } from "@/lib/analytics";
import { hashIp } from "@/lib/crypto";
import { clientIpFromHeaders } from "@/lib/rate-limit";
import {
  appendUtmParams,
  extractUtmParams,
  isSafeRedirectUrl,
  resolveSmartRedirect,
} from "@/lib/smart-routing";
import { triggerWebhooks } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(req: Request, ctx: Ctx) {
  await autoMigrate();
  const { code } = await ctx.params;
  const normalizedCode = (code ?? "").trim().toLowerCase();
  if (!normalizedCode || normalizedCode.length < 3 || normalizedCode.length > 32) {
    return NextResponse.json({ error: "Short link not found" }, { status: 404 });
  }

  const [row] = await db
    .select({
      id: links.id,
      profileId: links.profileId,
      title: links.title,
      url: links.url,
      isActive: links.isActive,
      scheduledAt: links.scheduledAt,
      expiresAt: links.expiresAt,
      routingRules: links.routingRules,
      analyticsEnabled: profiles.analyticsEnabled,
      profileSlug: profiles.slug,
    })
    .from(links)
    .innerJoin(profiles, eq(profiles.id, links.profileId))
    .where(eq(links.shortCode, normalizedCode))
    .limit(1);

  if (!row || !row.isActive) {
    return NextResponse.json({ error: "Short link not found" }, { status: 404 });
  }

  const now = new Date();
  if (row.scheduledAt && new Date(row.scheduledAt) > now) {
    return NextResponse.json({ error: "Short link is not active yet" }, { status: 404 });
  }
  if (row.expiresAt && new Date(row.expiresAt) <= now) {
    return NextResponse.json({ error: "Short link has expired" }, { status: 410 });
  }

  const reqUrl = new URL(req.url);
  const utm = extractUtmParams(reqUrl.searchParams);
  const ua = req.headers.get("user-agent") ?? "";
  const country =
    req.headers.get("x-vercel-ip-country") ??
    req.headers.get("cf-ipcountry") ??
    req.headers.get("x-country-code") ??
    "";
  const visitorKey = hashIp(clientIpFromHeaders(req.headers));

  const resolved = resolveSmartRedirect(row.url, row.routingRules, {
    userAgent: ua,
    country,
    visitorKey,
    linkId: row.id,
  });

  if (!isSafeRedirectUrl(resolved.url)) {
    return NextResponse.json({ error: "Invalid destination URL" }, { status: 400 });
  }

  const finalUrl = appendUtmParams(resolved.url, utm);

  after(async () => {
    await trackEvent({
      profileId: row.profileId,
      linkId: row.id,
      type: "click",
      headers: req.headers,
      analyticsEnabled: row.analyticsEnabled,
      utmSource: utm.utmSource,
      utmMedium: utm.utmMedium,
      utmCampaign: utm.utmCampaign,
      variant: resolved.variant,
    });
    await triggerWebhooks(row.profileId, "click", {
      profileSlug: row.profileSlug,
      linkId: row.id,
      title: row.title,
      url: finalUrl,
      shortCode: normalizedCode,
      variant: resolved.variant,
      matchedRule: resolved.matchedRule,
      ...utm,
    });
  });

  return NextResponse.redirect(finalUrl, {
    status: 307,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Robots-Tag": "noindex",
    },
  });
}
