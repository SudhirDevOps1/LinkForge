// 🩺 Link Health Checker — pure helper tests (no network needed)
import { describe, expect, it } from "vitest";
import {
  checkLinkBatch,
  checkLinkUrl,
  classifyLinkHealthStatus,
  isCheckableLinkUrl,
} from "@/lib/link-check";

describe("isCheckableLinkUrl", () => {
  it("accepts http and https URLs", () => {
    expect(isCheckableLinkUrl("https://example.com")).toBe(true);
    expect(isCheckableLinkUrl("http://example.com/path?x=1")).toBe(true);
  });
  it("rejects non-web schemes and malformed URLs", () => {
    expect(isCheckableLinkUrl("mailto:hi@example.com")).toBe(false);
    expect(isCheckableLinkUrl("tel:+911234567890")).toBe(false);
    expect(isCheckableLinkUrl("upi://pay?pa=test@upi")).toBe(false);
    expect(isCheckableLinkUrl("not a url")).toBe(false);
    expect(isCheckableLinkUrl("")).toBe(false);
  });
});

describe("classifyLinkHealthStatus", () => {
  it("treats 2xx as ok", () => {
    expect(classifyLinkHealthStatus(200)).toBe("ok");
    expect(classifyLinkHealthStatus(204)).toBe("ok");
  });
  it("treats 3xx as redirect", () => {
    expect(classifyLinkHealthStatus(301)).toBe("redirect");
    expect(classifyLinkHealthStatus(302)).toBe("redirect");
  });
  it("treats 4xx/5xx as broken", () => {
    expect(classifyLinkHealthStatus(404)).toBe("broken");
    expect(classifyLinkHealthStatus(410)).toBe("broken");
    expect(classifyLinkHealthStatus(500)).toBe("broken");
    expect(classifyLinkHealthStatus(503)).toBe("broken");
  });
});

describe("checkLinkUrl (no network)", () => {
  it("blocks unsupported schemes without probing", async () => {
    const res = await checkLinkUrl("mailto:test@example.com");
    expect(res.status).toBe("blocked");
    expect("id" in res).toBe(false);
  });
});

describe("checkLinkBatch", () => {
  it("returns [] for empty input", async () => {
    const out = await checkLinkBatch([]);
    expect(out).toEqual([]);
  });

  it("preserves input order and attaches ids", async () => {
    const calls: string[] = [];
    const out = await checkLinkBatch(
      [
        { id: "a", url: "https://slow.example" },
        { id: "b", url: "https://fast.example" },
        { id: "c", url: "https://broken.example" },
      ],
      {
        concurrency: 3,
        check: async (url) => {
          calls.push(url);
          const delay = url.includes("slow") ? 25 : url.includes("fast") ? 5 : 1;
          await new Promise((r) => setTimeout(r, delay));
          if (url.includes("broken")) {
            return { url, status: "broken" as const, httpStatus: 404 };
          }
          return { url, status: "ok" as const, httpStatus: 200 };
        },
      },
    );
    expect(calls).toHaveLength(3);
    expect(out.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(out.map((r) => r.status)).toEqual(["ok", "ok", "broken"]);
    expect(out[2]?.httpStatus).toBe(404);
  });

  it("honours the concurrency limit", async () => {
    let active = 0;
    let peak = 0;
    const items = Array.from({ length: 8 }, (_, i) => ({
      id: String(i),
      url: `https://example.com/${i}`,
    }));
    await checkLinkBatch(items, {
      concurrency: 2,
      check: async (url) => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
        return { url, status: "ok" as const, httpStatus: 200 };
      },
    });
    expect(peak).toBeLessThanOrEqual(2);
    expect(peak).toBe(2);
  });
});
