// =============================================================================
// 🏆 A/B Test Winner Calculator — Pure helper for Smart Link cards
// =============================================================================

export interface AbVariantStat {
  variant: string; // e.g. "ab:A", "ab:B"
  clicks: number;
}

export interface AbWinnerResult {
  winner: "A" | "B";
  winnerClicks: number;
  loserClicks: number;
  totalClicks: number;
  sharePct: number;
  liftPct: number;
}

/**
 * Determines whether variant A or B has a meaningful lead.
 * Requires at least `minTotal` combined clicks (default 20) and `minLiftPct`
 * advantage (default 10%) so tiny samples don't produce noisy badges.
 */
export function computeAbWinner(
  stats: AbVariantStat[],
  opts?: { minTotal?: number; minLiftPct?: number },
): AbWinnerResult | null {
  const minTotal = opts?.minTotal ?? 20;
  const minLiftPct = opts?.minLiftPct ?? 10;

  let clicksA = 0;
  let clicksB = 0;
  for (const s of stats) {
    const key = s.variant.trim().toLowerCase();
    if (key === "ab:a" || key === "a") clicksA += s.clicks;
    else if (key === "ab:b" || key === "b") clicksB += s.clicks;
  }

  const totalClicks = clicksA + clicksB;
  if (totalClicks < minTotal || clicksA === clicksB) return null;

  const winner: "A" | "B" = clicksA > clicksB ? "A" : "B";
  const winnerClicks = Math.max(clicksA, clicksB);
  const loserClicks = Math.min(clicksA, clicksB);
  const sharePct = Math.round((winnerClicks / totalClicks) * 100);
  const liftPct = loserClicks === 0 ? 100 : Math.round(((winnerClicks - loserClicks) / loserClicks) * 100);

  if (liftPct < minLiftPct) return null;

  return { winner, winnerClicks, loserClicks, totalClicks, sharePct, liftPct };
}

export const UTM_PRESETS = [
  { id: "ig", label: "Instagram Bio", utm_source: "instagram", utm_medium: "bio", utm_campaign: "profile" },
  { id: "yt", label: "YouTube Desc", utm_source: "youtube", utm_medium: "description", utm_campaign: "video" },
  { id: "wa", label: "WhatsApp", utm_source: "whatsapp", utm_medium: "chat", utm_campaign: "share" },
  { id: "nl", label: "Newsletter", utm_source: "newsletter", utm_medium: "email", utm_campaign: "broadcast" },
] as const;

export function buildPresetUtmUrl(
  baseUrl: string,
  preset: { utm_source: string; utm_medium: string; utm_campaign: string },
): string {
  try {
    const u = new URL(baseUrl);
    u.searchParams.set("utm_source", preset.utm_source);
    u.searchParams.set("utm_medium", preset.utm_medium);
    u.searchParams.set("utm_campaign", preset.utm_campaign);
    return u.toString();
  } catch {
    return baseUrl;
  }
}
