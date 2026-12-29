// =============================================================================
// 🔀 Smart Link Routing Engine (Dub.co-style)
// -----------------------------------------------------------------------------
// Priority order for resolving a destination URL:
//   1. Device Targeting (ios | android | desktop)
//   2. Geo-Targeting (2-letter ISO country code, e.g. IN, US, GB)
//   3. A/B Testing (deterministic weighted traffic split)
//   4. Default destination URL
//
// Pure & unit-testable — zero database dependencies.
// =============================================================================
import { createHash } from "node:crypto";

export interface RoutingRules {
  device?: {
    ios?: string;
    android?: string;
    desktop?: string;
  };
  geo?: Record<string, string>;
  ab?: Array<{
    id: string;
    url: string;
    weight: number;
  }>;
}

export interface RoutingContext {
  userAgent?: string;
  country?: string;
  visitorKey?: string;
  linkId?: string;
}

export interface RoutingResolution {
  url: string;
  matchedRule: "device" | "geo" | "ab" | "default";
  variant: string;
}

const SAFE_REDIRECT_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:", "upi:"]);

export function isSafeRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return SAFE_REDIRECT_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function detectDeviceTarget(userAgent = ""): "ios" | "android" | "desktop" {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  return "desktop";
}

function deterministicBucket(seed: string, totalWeight: number): number {
  const digest = createHash("sha256").update(seed).digest();
  // Read first 4 bytes as unsigned 32-bit integer
  const n = digest.readUInt32BE(0);
  return n % totalWeight;
}

/**
 * Normalizes raw JSON rules from DB (Postgres jsonb or SQLite text/object).
 */
export function parseRoutingRules(raw: unknown): RoutingRules | null {
  if (!raw) return null;
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  return obj as RoutingRules;
}

/**
 * Resolves the best destination URL for a link given the visitor's context.
 */
export function resolveSmartRedirect(
  defaultUrl: string,
  rawRules: unknown,
  ctx: RoutingContext = {},
): RoutingResolution {
  const rules = parseRoutingRules(rawRules);
  if (!rules) {
    return { url: defaultUrl, matchedRule: "default", variant: "default" };
  }

  // 1. Device Targeting (highest priority)
  if (rules.device) {
    const device = detectDeviceTarget(ctx.userAgent);
    const deviceUrl = rules.device[device];
    if (deviceUrl && isSafeRedirectUrl(deviceUrl)) {
      return { url: deviceUrl, matchedRule: "device", variant: `device:${device}` };
    }
  }

  // 2. Geo-Targeting (second priority)
  if (rules.geo && ctx.country) {
    const cc = ctx.country.trim().toUpperCase();
    // Case-insensitive lookup across keys
    const matchEntry = Object.entries(rules.geo).find(
      ([k]) => k.trim().toUpperCase() === cc,
    );
    if (matchEntry && matchEntry[1] && isSafeRedirectUrl(matchEntry[1])) {
      return { url: matchEntry[1], matchedRule: "geo", variant: `geo:${cc}` };
    }
  }

  // 3. A/B Testing (weighted deterministic split)
  if (Array.isArray(rules.ab) && rules.ab.length > 0) {
    const valid = rules.ab.filter(
      (v) => v && v.id && v.weight > 0 && v.url && isSafeRedirectUrl(v.url),
    );
    const totalWeight = valid.reduce((sum, v) => sum + v.weight, 0);
    if (valid.length > 0 && totalWeight > 0) {
      const seed = `${ctx.linkId ?? ""}:${ctx.visitorKey ?? Math.random().toString()}`;
      let cursor = deterministicBucket(seed, totalWeight);
      for (const variant of valid) {
        if (cursor < variant.weight) {
          return { url: variant.url, matchedRule: "ab", variant: `ab:${variant.id}` };
        }
        cursor -= variant.weight;
      }
      const fallback = valid[0];
      return { url: fallback.url, matchedRule: "ab", variant: `ab:${fallback.id}` };
    }
  }

  return { url: defaultUrl, matchedRule: "default", variant: "default" };
}

/**
 * Extracts UTM parameters from a URL's search params (length-capped).
 */
export function extractUtmParams(searchParams: URLSearchParams): {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
} {
  const clean = (v: string | null) =>
    (v ?? "")
      .trim()
      .slice(0, 100);
  return {
    utmSource: clean(searchParams.get("utm_source")),
    utmMedium: clean(searchParams.get("utm_medium")),
    utmCampaign: clean(searchParams.get("utm_campaign")),
  };
}

/**
 * Appends incoming UTM parameters to an http(s) destination URL without
 * overwriting any UTM params already defined on the target URL.
 */
export function appendUtmParams(
  destinationUrl: string,
  utm: { utmSource?: string; utmMedium?: string; utmCampaign?: string },
): string {
  try {
    const target = new URL(destinationUrl);
    if (target.protocol !== "http:" && target.protocol !== "https:") {
      return destinationUrl;
    }
    if (utm.utmSource && !target.searchParams.has("utm_source")) {
      target.searchParams.set("utm_source", utm.utmSource);
    }
    if (utm.utmMedium && !target.searchParams.has("utm_medium")) {
      target.searchParams.set("utm_medium", utm.utmMedium);
    }
    if (utm.utmCampaign && !target.searchParams.has("utm_campaign")) {
      target.searchParams.set("utm_campaign", utm.utmCampaign);
    }
    return target.toString();
  } catch {
    return destinationUrl;
  }
}
