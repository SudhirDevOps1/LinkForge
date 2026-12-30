// ⌘ Command menu, share URL helpers and accessible UI primitive tests
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DASHBOARD_PAGES,
  filterCommandItems,
  isCommandPaletteShortcut,
  isEditableTarget,
  type CommandSearchItem,
} from "@/lib/command-menu";
import { resolveShareUrl, safeFileStem } from "@/lib/share";
import { Dialog, Tabs } from "@/components/ui";

const ITEMS: CommandSearchItem[] = [
  { id: "links", label: "Links", hint: "/dashboard/links", keywords: ["cards"], group: "Pages" },
  {
    id: "analytics",
    label: "Analytics",
    hint: "/dashboard/analytics",
    keywords: ["stats", "traffic"],
    group: "Pages",
  },
  {
    id: "copy",
    label: "Copy public page link",
    hint: "/alice",
    keywords: ["copy", "share", "url"],
    group: "Actions",
  },
];

describe("command menu", () => {
  it("returns every item in original order for an empty query", () => {
    expect(filterCommandItems(ITEMS, "").map((i) => i.id)).toEqual(["links", "analytics", "copy"]);
    expect(filterCommandItems(ITEMS, "   ").map((i) => i.id)).toEqual(["links", "analytics", "copy"]);
  });

  it("matches labels, hints and keywords case-insensitively", () => {
    expect(filterCommandItems(ITEMS, "ANA").map((i) => i.id)).toEqual(["analytics"]);
    expect(filterCommandItems(ITEMS, "stats").map((i) => i.id)).toEqual(["analytics"]);
    expect(filterCommandItems(ITEMS, "/alice").map((i) => i.id)).toEqual(["copy"]);
  });

  it("requires all tokens to match", () => {
    expect(filterCommandItems(ITEMS, "copy share").map((i) => i.id)).toEqual(["copy"]);
    expect(filterCommandItems(ITEMS, "copy analytics")).toEqual([]);
  });

  it("ranks label prefix matches above substring matches", () => {
    expect(filterCommandItems(ITEMS, "link").map((i) => i.id)).toEqual(["links", "copy"]);
    expect(filterCommandItems(ITEMS, "zzz")).toEqual([]);
  });

  it("exposes a unique set of dashboard pages for navigation + palette", () => {
    const hrefs = DASHBOARD_PAGES.map((p) => p.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).toContain("/dashboard");
    expect(hrefs).toContain("/dashboard/links");
    expect(hrefs).toContain("/dashboard/analytics");
    expect(hrefs).toContain("/dashboard/settings");
    expect(DASHBOARD_PAGES.find((p) => p.href === "/dashboard/links")?.label).toBe("Links");
  });

  it("detects editable targets so shortcuts do not hijack typing", () => {
    expect(isEditableTarget({ tagName: "input" })).toBe(true);
    expect(isEditableTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isEditableTarget({ tagName: "select" })).toBe(true);
    expect(isEditableTarget({ tagName: "div", isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: "button" })).toBe(false);
    expect(isEditableTarget({ tagName: "div" })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });

  it("recognizes ⌘K / Ctrl+K but not plain K or Alt+K", () => {
    expect(isCommandPaletteShortcut({ key: "k", metaKey: true })).toBe(true);
    expect(isCommandPaletteShortcut({ key: "K", ctrlKey: true })).toBe(true);
    expect(isCommandPaletteShortcut({ key: "k" })).toBe(false);
    expect(isCommandPaletteShortcut({ key: "k", ctrlKey: true, altKey: true })).toBe(false);
    expect(isCommandPaletteShortcut({ key: "j", ctrlKey: true })).toBe(false);
  });
});

describe("share URL helpers", () => {
  it("normalizes absolute http(s) URLs", () => {
    expect(resolveShareUrl("https://example.com", "https://app.test")).toBe("https://example.com/");
    expect(resolveShareUrl("http://example.com/a?b=1", "https://app.test")).toBe(
      "http://example.com/a?b=1",
    );
  });

  it("resolves root-relative profile paths against the current origin", () => {
    expect(resolveShareUrl("/alice", "https://app.test")).toBe("https://app.test/alice");
    expect(resolveShareUrl("/alice?ref=qr", "https://app.test")).toBe(
      "https://app.test/alice?ref=qr",
    );
    expect(resolveShareUrl("/alice")).toBe("");
  });

  it("rejects unsafe or malformed share targets", () => {
    expect(resolveShareUrl("javascript:alert(1)", "https://app.test")).toBe("");
    expect(resolveShareUrl("data:text/html,<script>alert(1)</script>", "https://app.test")).toBe("");
    expect(resolveShareUrl("//evil.example", "https://app.test")).toBe("");
    expect(resolveShareUrl("", "https://app.test")).toBe("");
    expect(resolveShareUrl("/alice", "javascript:alert(1)")).toBe("");
  });

  it("builds safe download filenames", () => {
    expect(safeFileStem("Alice's Profile!")).toBe("alice-s-profile");
    expect(safeFileStem("   ")).toBe("linkforge");
    expect(safeFileStem("../../etc/passwd", "qr")).toBe("etc-passwd");
  });
});

describe("accessible UI primitives", () => {
  it("renders Tabs with tablist/tab semantics and accessible names", () => {
    const html = renderToStaticMarkup(
      createElement(Tabs, {
        tabs: [
          { id: "a", label: "Alpha" },
          { id: "b", label: "Beta" },
        ],
        active: "a",
        onChange: () => {},
      }),
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-selected="false"');
    expect(html).toContain('aria-label="Alpha"');
    expect(html).toContain('aria-label="Beta"');
    expect(html).toContain('tabindex="-1"');
  });

  it("renders Dialog with modal semantics and labelled title", () => {
    const html = renderToStaticMarkup(
      // eslint-disable-next-line react/no-children-prop -- React 19 createElement types require children in props
      createElement(Dialog, {
        open: true,
        onClose: () => {},
        title: "Edit Link",
        children: createElement("p", null, "Body"),
      }),
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="');
    expect(html).toContain(">Edit Link</h3>");
    expect(html).toContain('aria-label="Close dialog"');
    expect(html).toContain('type="button"');
  });

  it("does not render Dialog markup while closed", () => {
    const html = renderToStaticMarkup(
      // eslint-disable-next-line react/no-children-prop -- React 19 createElement types require children in props
      createElement(Dialog, { open: false, onClose: () => {}, title: "Hidden", children: "Body" }),
    );
    expect(html).toBe("");
  });
});
