import { describe, expect, it } from "vitest";
import {
  extractBioPageLinks,
  extractLatestRssItem,
  extractOpenGraphMeta,
  extractProductMeta,
  hashScrapeUrl,
  scrapeBatch,
} from "@/lib/scraper";

describe("extractOpenGraphMeta & extractProductMeta", () => {
  it("extracts OG title, description, thumbnail, and product price from meta tags", () => {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Awesome Starter Kit &amp; Guide" />
          <meta property="og:description" content="Ship faster today" />
          <meta property="og:image" content="/cover.png" />
          <meta property="og:site_name" content="Gumroad" />
          <meta property="product:price:amount" content="499" />
          <meta property="product:price:currency" content="inr" />
        </head>
      </html>
    `;
    const meta = extractOpenGraphMeta(html, "https://creator.gumroad.com/l/kit");
    expect(meta.title).toBe("Awesome Starter Kit & Guide");
    expect(meta.description).toBe("Ship faster today");
    expect(meta.thumbnailUrl).toBe("https://creator.gumroad.com/cover.png");
    expect(meta.siteName).toBe("Gumroad");
    expect(meta.price).toBe("499");
    expect(meta.currency).toBe("INR");
  });

  it("extracts price from JSON-LD Offer when meta tags are absent", () => {
    const html = `
      <script type="application/ld+json">
        {"@type":"Product","name":"Ebook","offers":{"@type":"Offer","price":"19.99","priceCurrency":"usd"}}
      </script>
    `;
    expect(extractProductMeta(html)).toEqual({ price: "19.99", currency: "USD" });
  });
});

describe("extractBioPageLinks", () => {
  it("extracts structured Linktree __NEXT_DATA__ links and skips unsafe URLs", () => {
    const html = `
      <script id="__NEXT_DATA__" type="application/json">
        ${JSON.stringify({
          props: {
            pageProps: {
              links: [
                { title: "My YouTube", url: "https://youtube.com/@demo" },
                { title: "Duplicate", url: "https://youtube.com/@demo" },
                { title: "Bad XSS", url: "javascript:alert(1)" },
                { title: "Portfolio", url: "https://demo.dev", thumbnail: "https://demo.dev/og.png" },
              ],
            },
          },
        })}
      </script>
    `;
    const res = extractBioPageLinks(html, "https://linktr.ee/demo");
    expect(res.source).toBe("linktr.ee");
    expect(res.links).toHaveLength(2);
    expect(res.links[0]).toEqual({ title: "My YouTube", url: "https://youtube.com/@demo", thumbnailUrl: null });
    expect(res.links[1]).toEqual({
      title: "Portfolio",
      url: "https://demo.dev/",
      thumbnailUrl: "https://demo.dev/og.png",
    });
  });

  it("falls back to external anchors on generic bio pages", () => {
    const html = `
      <a href="/about">Internal</a>
      <a href="https://github.com/SudhirDevOps1">GitHub Profile</a>
      <a href="https://x.com/sudhir">X Profile</a>
    `;
    const res = extractBioPageLinks(html, "https://sudhir.carrd.co");
    expect(res.links.map((l) => l.title)).toEqual(["GitHub Profile", "X Profile"]);
  });
});

describe("extractLatestRssItem", () => {
  it("parses Atom / YouTube XML entry", () => {
    const xml = `
      <feed>
        <entry>
          <title><![CDATA[Build Next.js Fast]]></title>
          <link rel="alternate" href="https://www.youtube.com/watch?v=abc123" />
          <media:thumbnail url="https://img.youtube.com/vi/abc123/hqdefault.jpg" />
          <published>2026-12-01T10:00:00Z</published>
        </entry>
      </feed>
    `;
    expect(extractLatestRssItem(xml)).toEqual({
      title: "Build Next.js Fast",
      url: "https://www.youtube.com/watch?v=abc123",
      thumbnailUrl: "https://img.youtube.com/vi/abc123/hqdefault.jpg",
      publishedAt: "2026-12-01T10:00:00Z",
    });
  });

  it("parses RSS 2.0 item", () => {
    const xml = `
      <rss><channel><item>
        <title>New Post</title>
        <link>https://blog.example.com/new-post</link>
        <pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate>
      </item></channel></rss>
    `;
    expect(extractLatestRssItem(xml)?.url).toBe("https://blog.example.com/new-post");
  });
});

describe("hashScrapeUrl & scrapeBatch", () => {
  it("hashes URLs deterministically ignoring fragments", () => {
    expect(hashScrapeUrl("https://example.com/page#top")).toBe(
      hashScrapeUrl("https://example.com/page"),
    );
  });

  it("isolates partial failures in bounded batch", async () => {
    const results = await scrapeBatch(
      ["https://ok.example.com", "https://fail.example.com"],
      async (url) => {
        if (url.includes("fail")) throw new Error("timeout");
        return { title: "OK" };
      },
      { concurrency: 2 },
    );
    expect(results[0]).toEqual({ url: "https://ok.example.com", ok: true, data: { title: "OK" } });
    expect(results[1].ok).toBe(false);
    expect(results[1].error).toBe("timeout");
  });
});
