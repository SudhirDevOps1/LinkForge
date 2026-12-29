import { describe, expect, it } from "vitest";
import { isBotUserAgent } from "@/lib/analytics";
import { isPrivateIPv4, isPrivateIPv6 } from "@/lib/outbound";
import {
  appendUtmParams,
  detectDeviceTarget,
  extractUtmParams,
  resolveSmartRedirect,
} from "@/lib/smart-routing";
import {
  RESERVED_SLUGS,
  profileUpdateSchema,
  routingRulesSchema,
  shortCodeSchema,
} from "@/lib/validations";

describe("pixel ID XSS protection", () => {
  it("accepts valid Meta, TikTok, and GA pixel IDs", () => {
    const res = profileUpdateSchema.safeParse({
      metaPixelId: "123456789012345",
      tiktokPixelId: "CABCDEF123456789",
      googleAnalyticsId: "G-ABC123XYZ0",
    });
    expect(res.success).toBe(true);
  });

  it("allows clearing pixel IDs with empty string", () => {
    const res = profileUpdateSchema.safeParse({
      metaPixelId: "",
      tiktokPixelId: "",
      googleAnalyticsId: "",
    });
    expect(res.success).toBe(true);
  });

  it("rejects XSS payloads in pixel IDs", () => {
    expect(
      profileUpdateSchema.safeParse({ metaPixelId: "');alert(1);//" }).success,
    ).toBe(false);
    expect(
      profileUpdateSchema.safeParse({ tiktokPixelId: "abc');alert(1);//" }).success,
    ).toBe(false);
    expect(
      profileUpdateSchema.safeParse({ googleAnalyticsId: "G-123');alert(1);//" }).success,
    ).toBe(false);
  });
});

describe("SSRF private IP hardening", () => {
  it("blocks 0.0.0.0/8, CGNAT 100.64.0.0/10, multicast, and reserved IPv4", () => {
    expect(isPrivateIPv4("0.0.0.0")).toBe(true);
    expect(isPrivateIPv4("0.1.2.3")).toBe(true);
    expect(isPrivateIPv4("100.64.0.1")).toBe(true);
    expect(isPrivateIPv4("100.127.255.254")).toBe(true);
    expect(isPrivateIPv4("224.0.0.1")).toBe(true);
    expect(isPrivateIPv4("240.0.0.1")).toBe(true);
    expect(isPrivateIPv4("8.8.8.8")).toBe(false);
    expect(isPrivateIPv4("100.63.255.255")).toBe(false);
  });

  it("blocks IPv4-mapped IPv6 private addresses", () => {
    expect(isPrivateIPv6("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateIPv6("::ffff:169.254.169.254")).toBe(true);
    expect(isPrivateIPv6("::ffff:10.0.0.1")).toBe(true);
    expect(isPrivateIPv6("::ffff:7f00:1")).toBe(true);
    expect(isPrivateIPv6("::ffff:8.8.8.8")).toBe(false);
  });
});

describe("smart short links & routing rules", () => {
  it("reserves /s slug for short links", () => {
    expect(RESERVED_SLUGS.has("s")).toBe(true);
  });

  it("validates short codes and routing rules", () => {
    expect(shortCodeSchema.safeParse("launch-2026").success).toBe(true);
    expect(shortCodeSchema.safeParse("ab").success).toBe(false);
    expect(shortCodeSchema.safeParse("bad code!").success).toBe(false);
    expect(
      routingRulesSchema.safeParse({
        device: { ios: "https://apps.apple.com/app/id123" },
        geo: { IN: "https://example.in" },
        ab: [
          { id: "A", url: "https://example.com/a", weight: 50 },
          { id: "B", url: "https://example.com/b", weight: 50 },
        ],
      }).success,
    ).toBe(true);
  });

  it("detects device targets accurately", () => {
    expect(detectDeviceTarget("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe("ios");
    expect(detectDeviceTarget("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("android");
    expect(detectDeviceTarget("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
  });

  it("respects priority: device > geo > A/B > default", () => {
    const rules = {
      device: { ios: "https://ios.example.com" },
      geo: { IN: "https://in.example.com" },
      ab: [
        { id: "A", url: "https://a.example.com", weight: 50 },
        { id: "B", url: "https://b.example.com", weight: 50 },
      ],
    };

    const iosHit = resolveSmartRedirect("https://default.example.com", rules, {
      userAgent: "iPhone",
      country: "IN",
      visitorKey: "v1",
      linkId: "l1",
    });
    expect(iosHit.matchedRule).toBe("device");
    expect(iosHit.url).toBe("https://ios.example.com");

    const geoHit = resolveSmartRedirect("https://default.example.com", rules, {
      userAgent: "Windows",
      country: "in",
      visitorKey: "v1",
      linkId: "l1",
    });
    expect(geoHit.matchedRule).toBe("geo");
    expect(geoHit.url).toBe("https://in.example.com");

    const abHit1 = resolveSmartRedirect("https://default.example.com", rules, {
      userAgent: "Windows",
      country: "US",
      visitorKey: "visitor-xyz",
      linkId: "l1",
    });
    const abHit2 = resolveSmartRedirect("https://default.example.com", rules, {
      userAgent: "Windows",
      country: "US",
      visitorKey: "visitor-xyz",
      linkId: "l1",
    });
    expect(abHit1.matchedRule).toBe("ab");
    expect(abHit1.url).toBe(abHit2.url); // deterministic per visitor
  });

  it("ignores unsafe javascript: URLs in routing rules", () => {
    const res = resolveSmartRedirect(
      "https://safe.example.com",
      { device: { ios: "javascript:alert(1)" } },
      { userAgent: "iPhone" },
    );
    expect(res.matchedRule).toBe("default");
    expect(res.url).toBe("https://safe.example.com");
  });

  it("extracts and appends UTM params without overwriting existing ones", () => {
    const utm = extractUtmParams(
      new URLSearchParams("utm_source=twitter&utm_medium=social&utm_campaign=launch"),
    );
    expect(utm).toEqual({
      utmSource: "twitter",
      utmMedium: "social",
      utmCampaign: "launch",
    });
    const out = appendUtmParams("https://example.com/offer?utm_source=existing", utm);
    const parsed = new URL(out);
    expect(parsed.searchParams.get("utm_source")).toBe("existing");
    expect(parsed.searchParams.get("utm_medium")).toBe("social");
    expect(parsed.searchParams.get("utm_campaign")).toBe("launch");
  });
});

describe("bot filtering", () => {
  it("detects known bots and crawlers", () => {
    expect(isBotUserAgent("Googlebot/2.1 (+http://www.google.com/bot.html)")).toBe(true);
    expect(isBotUserAgent("Twitterbot/1.0")).toBe(true);
    expect(isBotUserAgent("Discordbot/2.0")).toBe(true);
    expect(isBotUserAgent("facebookexternalhit/1.1")).toBe(true);
    expect(isBotUserAgent("curl/8.4.0")).toBe(true);
    expect(isBotUserAgent("HeadlessChrome/120.0")).toBe(true);
  });

  it("allows normal human browsers", () => {
    expect(
      isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36"),
    ).toBe(false);
    expect(
      isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1"),
    ).toBe(false);
  });
});
