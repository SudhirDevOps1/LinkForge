// 🌐 Public REST API v1 + link patch helpers — pure unit tests
import { afterEach, describe, expect, it } from "vitest";
import {
  resolveV1CorsOrigin,
  serializeV1Link,
  v1CorsHeaders,
} from "@/lib/api-v1";
import { buildLinkPatch, toNullableDate } from "@/lib/link-patch";
import type { Link } from "@/db/schema";

const ORIGINAL_CORS = process.env.API_CORS_ORIGINS;

afterEach(() => {
  if (ORIGINAL_CORS === undefined) delete process.env.API_CORS_ORIGINS;
  else process.env.API_CORS_ORIGINS = ORIGINAL_CORS;
});

describe("serializeV1Link", () => {
  const base = {
    id: "l1",
    profileId: "p1",
    title: "Portfolio",
    url: "https://example.com",
    description: "My work",
    icon: "link",
    type: "link",
    size: "standard",
    thumbnailUrl: null,
    badge: null,
    isActive: true,
    isPinned: false,
    isSpotlight: false,
    position: 0,
    scheduledAt: null,
    expiresAt: null,
    shortCode: "portfolio",
    routingRules: { device: { ios: "https://apps.apple.com/app/id123" } },
    createdAt: new Date("2026-01-02T03:04:05.000Z"),
    updatedAt: new Date("2026-01-03T03:04:05.000Z"),
  } as unknown as Link;

  it("returns stable documented fields with ISO dates", () => {
    const out = serializeV1Link(base);
    expect(out).toMatchObject({
      id: "l1",
      title: "Portfolio",
      url: "https://example.com",
      description: "My work",
      isActive: true,
      isPinned: false,
      position: 0,
      scheduledAt: null,
      expiresAt: null,
      shortCode: "portfolio",
      routingRules: { device: { ios: "https://apps.apple.com/app/id123" } },
      createdAt: "2026-01-02T03:04:05.000Z",
      updatedAt: "2026-01-03T03:04:05.000Z",
    });
    expect(out).not.toHaveProperty("profileId");
  });

  it("converts scheduled/expired dates to ISO strings", () => {
    const out = serializeV1Link({
      ...base,
      scheduledAt: new Date("2026-05-01T00:00:00.000Z"),
      expiresAt: "2026-06-01T00:00:00.000Z",
    } as unknown as Link);
    expect(out.scheduledAt).toBe("2026-05-01T00:00:00.000Z");
    expect(out.expiresAt).toBe("2026-06-01T00:00:00.000Z");
  });

  it("returns null for invalid/missing dates", () => {
    const out = serializeV1Link({
      ...base,
      scheduledAt: "not-a-date",
      expiresAt: undefined,
    } as unknown as Link);
    expect(out.scheduledAt).toBeNull();
    expect(out.expiresAt).toBeNull();
  });
});

describe("v1 CORS helpers", () => {
  it("wildcards when API_CORS_ORIGINS is unset", () => {
    delete process.env.API_CORS_ORIGINS;
    expect(resolveV1CorsOrigin("https://app.example")).toBe("*");
    const headers = v1CorsHeaders(undefined, "https://app.example");
    expect(headers["Access-Control-Allow-Origin"]).toBe("*");
    expect(headers.Vary).toBeUndefined();
  });

  it("reflects an allow-listed request origin with Vary: Origin", () => {
    process.env.API_CORS_ORIGINS = "https://a.example,https://b.example";
    expect(resolveV1CorsOrigin("https://b.example")).toBe("https://b.example");
    const headers = v1CorsHeaders(undefined, "https://b.example");
    expect(headers["Access-Control-Allow-Origin"]).toBe("https://b.example");
    expect(headers.Vary).toBe("Origin");
  });

  it("falls back to first allowed origin for unknown origins", () => {
    process.env.API_CORS_ORIGINS = "https://a.example,https://b.example";
    expect(resolveV1CorsOrigin("https://evil.example")).toBe("https://a.example");
    expect(resolveV1CorsOrigin(null)).toBe("https://a.example");
  });

  it("supports explicit wildcard inside the list", () => {
    process.env.API_CORS_ORIGINS = "https://a.example,*";
    expect(resolveV1CorsOrigin("https://x.example")).toBe("*");
  });

  it("merges extra headers (rate limit metadata)", () => {
    delete process.env.API_CORS_ORIGINS;
    const headers = v1CorsHeaders({ "X-RateLimit-Limit": "60" });
    expect(headers["X-RateLimit-Limit"]).toBe("60");
    expect(headers["Access-Control-Allow-Methods"]).toContain("PATCH");
    expect(headers["Access-Control-Allow-Headers"]).toContain("Authorization");
  });
});

describe("link patch helpers", () => {
  it("toNullableDate handles undefined, empty, null, invalid and valid", () => {
    expect(toNullableDate(undefined)).toBeUndefined();
    expect(toNullableDate("")).toBeNull();
    expect(toNullableDate(null)).toBeNull();
    expect(toNullableDate("nope")).toBeNull();
    const d = toNullableDate("2026-05-01T00:00:00.000Z");
    expect(d).toBeInstanceOf(Date);
    expect((d as Date).toISOString()).toBe("2026-05-01T00:00:00.000Z");
  });

  it("buildLinkPatch skips undefined, normalises nullables and stamps updatedAt", () => {
    const now = new Date("2026-07-01T00:00:00.000Z");
    const patch = buildLinkPatch(
      {
        title: "New",
        isActive: false,
        scheduledAt: "",
        expiresAt: "2026-08-01T00:00:00.000Z",
        thumbnailUrl: "",
        badge: null,
        description: undefined,
      },
      now,
    );
    expect(patch).toEqual({
      updatedAt: now,
      title: "New",
      isActive: false,
      scheduledAt: null,
      expiresAt: new Date("2026-08-01T00:00:00.000Z"),
      thumbnailUrl: null,
      badge: null,
    });
    expect(patch).not.toHaveProperty("description");
  });

  it("buildLinkPatch converts invalid dates to null", () => {
    const now = new Date("2026-07-01T00:00:00.000Z");
    const patch = buildLinkPatch({ scheduledAt: "garbage" }, now);
    expect(patch.scheduledAt).toBeNull();
  });
});
