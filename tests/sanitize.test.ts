// 🧹 Sanitizer hardening tests — stored XSS / CSS injection payloads
import { describe, expect, it } from "vitest";
import { sanitizeCss as sanitizeCssValidation, sanitizeText } from "@/lib/validations";
import { sanitizeCss as sanitizeCssDesign } from "@/lib/design";

describe("sanitizeText", () => {
  it("returns empty string for null/undefined/non-string", () => {
    expect(sanitizeText(null)).toBe("");
    expect(sanitizeText(undefined)).toBe("");
    expect(sanitizeText(42 as unknown as string)).toBe("");
  });

  it("preserves normal creator text", () => {
    expect(sanitizeText("  Creator & Designer 🚀  ")).toBe("Creator & Designer 🚀");
    expect(sanitizeText("Price < 100 & free shipping")).toBe("Price < 100 & free shipping");
  });

  it("strips script blocks including content", () => {
    expect(sanitizeText("Hello <script>alert(1)</script>World")).toBe("Hello World");
    expect(sanitizeText("<SCRIPT src=//evil.example/x.js></SCRIPT>ok")).toBe("ok");
  });

  it("strips nested/obfuscated script payloads across multiple passes", () => {
    const out = sanitizeText("<scr<script>ipt>alert(1)</scr</script>ipt>");
    expect(out.toLowerCase()).not.toContain("<script");
    expect(out.toLowerCase()).not.toContain("alert(1)");
  });

  it("strips javascript:/vbscript: pseudo-protocols including whitespace obfuscation", () => {
    expect(sanitizeText("javascript:alert(1)")).not.toContain("javascript:");
    expect(sanitizeText("java\tscript:alert(1)").toLowerCase()).not.toContain("script:");
    expect(sanitizeText("vbscript:msgbox(1)").toLowerCase()).not.toContain("vbscript:");
    expect(sanitizeText("data:text/html,<h1>x</h1>").toLowerCase()).not.toContain("text/html");
  });

  it("strips inline event handlers and dangerous tags", () => {
    expect(sanitizeText('<img src=x onerror="alert(1)">')).not.toMatch(/onerror/i);
    const out = sanitizeText("<iframe src=//evil.example></iframe><b>safe</b>");
    expect(out).not.toContain("<iframe");
    expect(out).toContain("<b>safe</b>");
    expect(sanitizeText('<svg onload=alert(1)></svg>')).not.toMatch(/onload/i);
  });

  it("removes control characters used for obfuscation", () => {
    const out = sanitizeText("java\u0000script:alert(1)");
    expect(out.toLowerCase()).not.toContain("javascript:");
    expect(out).not.toContain("\u0000");
  });
});

describe("sanitizeCss (validations)", () => {
  it("keeps harmless CSS intact", () => {
    expect(sanitizeCssValidation(".card { color: #fff; border-radius: 12px; }")).toBe(
      ".card { color: #fff; border-radius: 12px; }",
    );
    expect(sanitizeCssValidation("")).toBe("");
  });

  it("strips @import and @charset rules", () => {
    expect(sanitizeCssValidation('@import url("https://evil.example/a.css");')).toBe("");
    expect(sanitizeCssValidation("@import 'evil.css'; .a{color:red}")).toBe(".a{color:red}");
    expect(sanitizeCssValidation('@charset "utf-8"; .a{color:red}')).toBe(".a{color:red}");
  });

  it("strips expression(), javascript:/vbscript:, -moz-binding and behavior", () => {
    expect(sanitizeCssValidation("width: expression(alert(1));")).not.toMatch(/expression\s*\(/i);
    expect(sanitizeCssValidation("background: url(javascript:alert(1));").toLowerCase()).not.toContain(
      "javascript:",
    );
    expect(sanitizeCssValidation("width: e\\xpression(alert(1));").toLowerCase()).not.toContain(
      "expression(",
    );
    expect(sanitizeCssValidation("behavior: url(x.htc);")).not.toMatch(/behavior\s*:/i);
    expect(sanitizeCssValidation("-moz-binding: url(x.xml);")).not.toMatch(/-moz-binding/i);
  });

  it("strips data:text/html urls and closing style tags", () => {
    expect(sanitizeCssValidation("background:url('data:text/html,<script>');").toLowerCase()).not.toContain(
      "text/html",
    );
    expect(sanitizeCssValidation("</style><script>alert(1)</script>")).not.toContain("</style");
  });

  it("defeats multi-pass obfuscation (nested @import / javascript)", () => {
    const out = sanitizeCssValidation("@im@import port url('x');");
    expect(out.toLowerCase()).not.toContain("@import port");
    expect(out.toLowerCase()).not.toContain("@import");
    // nested @import is removed on a second pass
    expect(sanitizeCssValidation("@im@import port 'x';")).not.toContain("@import port");
  });
});

describe("sanitizeCss (design)", () => {
  it("keeps safe CSS and strips dangerous constructs", () => {
    expect(sanitizeCssDesign(".x{color:red}")).toBe(".x{color:red}");
    expect(sanitizeCssDesign('@import url("evil.css"); .x{color:red}')).toBe(".x{color:red}");
    expect(sanitizeCssDesign("background:url(javascript:alert(1))").toLowerCase()).not.toContain(
      "javascript:",
    );
    expect(sanitizeCssDesign("width:expression(alert(1))")).not.toMatch(/expression\s*\(/i);
  });

  it("caps output at 4000 characters", () => {
    expect(sanitizeCssDesign("a{color:red}".repeat(1000)).length).toBeLessThanOrEqual(4000);
  });
});
