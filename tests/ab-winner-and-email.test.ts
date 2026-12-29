import { describe, expect, it } from "vitest";
import { buildPresetUtmUrl, computeAbWinner, UTM_PRESETS } from "@/lib/ab-winner";
import { markdownToSafeHtml } from "@/lib/mail";

describe("A/B winner calculator", () => {
  it("ignores noisy small samples and ties", () => {
    expect(computeAbWinner([{ variant: "ab:A", clicks: 5 }, { variant: "ab:B", clicks: 1 }])).toBeNull();
    expect(computeAbWinner([{ variant: "ab:A", clicks: 20 }, { variant: "ab:B", clicks: 20 }])).toBeNull();
  });

  it("identifies a clear winner with share and lift percentages", () => {
    const res = computeAbWinner([
      { variant: "ab:A", clicks: 20 },
      { variant: "ab:B", clicks: 30 },
    ]);
    expect(res).toEqual({
      winner: "B",
      winnerClicks: 30,
      loserClicks: 20,
      totalClicks: 50,
      sharePct: 60,
      liftPct: 50,
    });
  });
});

describe("UTM preset URL builder", () => {
  it("appends preset parameters cleanly", () => {
    const out = buildPresetUtmUrl("https://linkforge.dev/s/launch", UTM_PRESETS[0]);
    const u = new URL(out);
    expect(u.searchParams.get("utm_source")).toBe("instagram");
    expect(u.searchParams.get("utm_medium")).toBe("bio");
    expect(u.searchParams.get("utm_campaign")).toBe("profile");
  });
});

describe("XSS-safe email markdown renderer", () => {
  it("escapes raw HTML tags and blocks javascript: links", () => {
    const html = markdownToSafeHtml(
      "# Hello <script>alert(1)</script>\n\n[Click](javascript:alert(1)) and [Docs](https://linkforge.dev)",
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('<a href="https://linkforge.dev"');
  });
});
