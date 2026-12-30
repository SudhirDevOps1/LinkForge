// 🔗 URL host matching + HTML text/sanitizer regression tests
import { describe, expect, it } from "vitest";
import {
  hostMatches,
  isSafeHttpUrl,
  parseUrl,
  safeHttpUrl,
  urlMatchesHost,
} from "@/lib/url";
import {
  decodeHtmlEntities,
  htmlToPlainText,
  stripHtmlTags,
} from "@/lib/html-text";
import { sanitizeBlogHtml } from "@/lib/html-sanitize";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SafeBlogHtml } from "@/components/safe-blog-html";

describe("url host matching", () => {
  it("matches exact hosts and subdomains only", () => {
    const youtube = ["youtube.com", "youtu.be"] as const;
    expect(hostMatches("youtube.com", youtube)).toBe(true);
    expect(hostMatches("www.youtube.com", youtube)).toBe(true);
    expect(hostMatches("m.youtube.com.", youtube)).toBe(true);
    expect(hostMatches("youtu.be", youtube)).toBe(true);
    // suffix-confusion attacks must fail
    expect(hostMatches("evilyoutube.com", youtube)).toBe(false);
    expect(hostMatches("youtube.com.evil.example", youtube)).toBe(false);
    expect(hostMatches("evil.example", youtube)).toBe(false);
    expect(hostMatches("", youtube)).toBe(false);
  });

  it("urlMatchesHost parses the URL instead of substring matching", () => {
    expect(urlMatchesHost("https://www.youtube.com/watch?v=abc", ["youtube.com"])).toBe(true);
    // old `url.includes("youtube.com")` bypasses
    expect(urlMatchesHost("https://evil.example/youtube.com", ["youtube.com"])).toBe(false);
    expect(urlMatchesHost("https://evil.youtube.com.attacker.test", ["youtube.com"])).toBe(false);
    expect(urlMatchesHost("javascript:alert('youtube.com')", ["youtube.com"])).toBe(false);
    expect(urlMatchesHost("not a url", ["youtube.com"])).toBe(false);
    expect(urlMatchesHost(null, ["youtube.com"])).toBe(false);
  });

  it("safeHttpUrl only allows http(s) URLs", () => {
    expect(safeHttpUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(safeHttpUrl("http://example.com")).toBe("http://example.com/");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeHttpUrl("vbscript:msgbox(1)")).toBeNull();
    expect(safeHttpUrl("mailto:a@b.com")).toBeNull();
    expect(safeHttpUrl("//evil.example")).toBeNull();
    expect(isSafeHttpUrl("https://example.com")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
  });

  it("parseUrl handles empty/invalid input", () => {
    expect(parseUrl("")).toBeNull();
    expect(parseUrl("   ")).toBeNull();
    expect(parseUrl(null)).toBeNull();
    expect(parseUrl("<script>")).toBeNull();
    expect(parseUrl("https://example.com")?.hostname).toBe("example.com");
  });
});

describe("html-text helpers", () => {
  it("decodes entities in a single pass (no double unescaping)", () => {
    expect(decodeHtmlEntities("Tom &amp; Jerry")).toBe("Tom & Jerry");
    expect(decodeHtmlEntities("&lt;b&gt;bold&lt;/b&gt;")).toBe("<b>bold</b>");
    // Must NOT turn `&amp;lt;` into `<`
    expect(decodeHtmlEntities("&amp;lt;script&amp;gt;")).toBe("&lt;script&gt;");
    expect(decodeHtmlEntities("&#x3c;script&#x3e;")).toBe("<script>");
    expect(decodeHtmlEntities("&#60;img&#62;")).toBe("<img>");
    expect(decodeHtmlEntities("no entities")).toBe("no entities");
  });

  it("stripHtmlTags removes markup without breaking plain text", () => {
    expect(stripHtmlTags("<p>Hello <b>world</b></p>")).toBe("Hello world");
    expect(stripHtmlTags("Price < 100 & free shipping")).toBe("Price < 100 & free shipping");
    expect(stripHtmlTags("a < b and c > d")).toBe("a < b and c > d");
    // nested/obfuscated payload cannot reconstruct a tag
    expect(stripHtmlTags("<scr<script>ipt>alert(1)</script>")).not.toContain("<script");
  });

  it("htmlToPlainText decodes, strips tags, and collapses whitespace", () => {
    expect(htmlToPlainText("<p>Hello&nbsp;&nbsp;<b>world</b></p>\n\n  more")).toBe(
      "Hello world more",
    );
  });
});

describe("sanitizeBlogHtml", () => {
  it("keeps allowlisted formatting tags", () => {
    const html = sanitizeBlogHtml('<h2>Title</h2><p>Hello <strong>world</strong></p>');
    expect(html).toBe("<h2>Title</h2><p>Hello <strong>world</strong></p>");
  });

  it("strips scripts, styles, iframes and event handlers", () => {
    const out = sanitizeBlogHtml(
      '<p onclick="alert(1)">safe</p><script>alert(2)</script><iframe src="https://evil.example"></iframe><img src=x onerror=alert(3)>',
    );
    expect(out).not.toContain("script");
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("onerror");
    expect(out).not.toContain("iframe");
    expect(out).toContain("<p>safe</p>");
  });

  it("rejects javascript:, data:, and vbscript: URLs in links/images", () => {
    const out = sanitizeBlogHtml(
      '<a href="javascript:alert(1)">bad</a><a href="data:text/html,<script>x</script>">d</a><a href="vbscript:msgbox(1)">v</a><img src="javascript:alert(2)" alt="x"><img src="https://cdn.example/a.png" alt="ok">',
    );
    expect(out.toLowerCase()).not.toContain("javascript:");
    expect(out.toLowerCase()).not.toContain("data:text/html");
    expect(out.toLowerCase()).not.toContain("vbscript:");
    expect(out).toContain("<a>bad</a>");
    expect(out).toContain('<img src="https://cdn.example/a.png" alt="ok"');
  });

  it("adds safe link attributes and keeps http(s) links", () => {
    const out = sanitizeBlogHtml('<a href="https://example.com/x">link</a>');
    expect(out).toContain('href="https://example.com/x"');
    expect(out).toContain('rel="noopener noreferrer nofollow"');
  });

  it("drops nested dropped elements entirely", () => {
    const out = sanitizeBlogHtml("<div>before<script>if (a < b) { alert(1) }</script>after</div>");
    expect(out).toBe("<div>beforeafter</div>");
  });
});

describe("SafeBlogHtml React renderer", () => {
  it("renders allowlisted HTML and escapes dangerous content", () => {
    const markup = renderToStaticMarkup(
      createElement(SafeBlogHtml, {
        html: '<h2>Title</h2><p onclick="alert(1)">Hello <strong>world</strong> &amp; friends</p><script>alert("xss")</script><img src="javascript:alert(2)" alt="x"><a href="javascript:alert(3)">bad</a><a href="https://example.com">ok</a>',
      }),
    );
    expect(markup).toContain("<h2");
    expect(markup).toContain("Hello");
    expect(markup).toContain("<strong");
    expect(markup).toContain("world");
    expect(markup).toContain("&amp; friends");
    expect(markup).not.toContain("onclick");
    expect(markup).not.toContain("script");
    expect(markup).not.toContain("javascript:");
    expect(markup).toContain("bad");
    expect(markup).toContain('href="https://example.com/"');
    expect(markup).toContain('rel="noopener noreferrer nofollow"');
  });

  it("does not render raw HTML from text input (plain text stays escaped)", () => {
    const markup = renderToStaticMarkup(
      createElement(SafeBlogHtml, { html: "Price < 100 & <script>alert(1)</script>" }),
    );
    expect(markup).not.toContain("<script");
    expect(markup).toContain("Price &lt; 100");
  });
});
