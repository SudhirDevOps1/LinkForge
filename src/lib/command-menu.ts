// =============================================================================
// ⌘ Command menu helpers — shared dashboard navigation + fuzzy filter
// Pure (no DOM/React) so components and unit tests can share the same logic.
// =============================================================================

export interface CommandSearchItem {
  id: string;
  label: string;
  hint?: string;
  keywords?: readonly string[];
  group?: string;
}

export const DASHBOARD_PAGES = [
  { href: "/dashboard", label: "Overview", keywords: ["home", "homepage", "stats", "checklist"] },
  { href: "/dashboard/links", label: "Links", keywords: ["link", "cards", "short links", "blog"] },
  { href: "/dashboard/blog", label: "Daily Blog", keywords: ["blog", "posts", "journal", "microblog"] },
  { href: "/dashboard/store", label: "Monetize", keywords: ["store", "products", "orders", "coupons", "checkout"] },
  { href: "/dashboard/media", label: "Media", keywords: ["media", "files", "uploads", "images", "video"] },
  { href: "/dashboard/appearance", label: "Appearance", keywords: ["theme", "design", "style", "layout", "colors"] },
  { href: "/dashboard/analytics", label: "Analytics", keywords: ["stats", "traffic", "clicks", "views", "reports"] },
  { href: "/dashboard/subscribers", label: "Subscribers", keywords: ["email", "newsletter", "audience", "broadcasts"] },
  { href: "/dashboard/integrations", label: "Integrations", keywords: ["webhooks", "api", "keys", "github", "rss", "connect"] },
  { href: "/dashboard/settings", label: "Settings", keywords: ["profile", "account", "domain", "seo", "password"] },
] as const;

function scoreItem(item: CommandSearchItem, tokens: readonly string[]): number {
  const label = item.label.toLowerCase();
  const hint = (item.hint ?? "").toLowerCase();
  const keywords = (item.keywords ?? []).map((k) => k.toLowerCase());
  const haystack = [label, hint, ...keywords].join(" ");

  let total = 0;
  for (const token of tokens) {
    if (!haystack.includes(token)) return -1;
    if (label === token) total += 120;
    else if (label.startsWith(token)) total += 90;
    else if (label.includes(token)) total += 70;
    else if (keywords.some((k) => k === token)) total += 60;
    else if (keywords.some((k) => k.startsWith(token))) total += 50;
    else if (hint.includes(token)) total += 30;
    else total += 10;
    // Reward prefix matches on word boundaries (e.g. "ap" -> "Appearance")
    if (label.split(/\s+/).some((word) => word.startsWith(token))) total += 15;
  }
  return total;
}

/**
 * Filter command items by a multi-token query. Every token must match the
 * label, hint, or keywords. Results stay sorted by relevance, with ties
 * preserving the original order (Array.prototype.sort is stable).
 */
export function filterCommandItems<T extends CommandSearchItem>(
  items: readonly T[],
  query: string,
): T[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...items];

  const scored: Array<{ item: T; score: number; index: number }> = [];
  items.forEach((item, index) => {
    const score = scoreItem(item, tokens);
    if (score >= 0) scored.push({ item, score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.item);
}

/**
 * True when a keyboard event target is a text-entry control where global
 * single-key shortcuts should not hijack typing.
 */
export function isEditableTarget(
  target: { tagName?: string; isContentEditable?: boolean } | null | undefined,
): boolean {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = (target.tagName ?? "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** True for the platform-common command palette shortcut (⌘K / Ctrl+K). */
export function isCommandPaletteShortcut(
  event: { key?: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean },
): boolean {
  if (!event.key || event.key.toLowerCase() !== "k") return false;
  if (event.altKey) return false;
  return Boolean(event.metaKey || event.ctrlKey);
}
