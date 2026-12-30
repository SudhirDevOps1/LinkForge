// =============================================================================
// 🧼 Allowlist HTML sanitizer for creator blog posts (`format: "html"`)
// -----------------------------------------------------------------------------
// Character-scanner based (no regex tag stripping). Only allowlisted tags are
// re-emitted (with normalized, attribute-free markup); dangerous elements are
// dropped together with their content; everything else is discarded while its
// text is kept. URLs are parsed and protocol-checked before being allowed.
// Browser + server safe (no Node built-ins).
// =============================================================================
import { decodeHtmlEntities } from "./html-text";

/** Tags that are safe to keep when written by the creator. */
const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "div", "span",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "dl", "dt", "dd",
  "blockquote", "pre", "code",
  "strong", "em", "b", "i", "u", "s", "del", "ins", "mark", "small", "sub", "sup",
  "a", "img", "figure", "figcaption",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

/** Elements dropped together with everything inside them. */
const DROP_WITH_CONTENT = new Set([
  "script", "style", "iframe", "object", "embed", "svg", "math",
  "template", "noscript", "textarea", "title", "xmp", "noembed", "noframes",
  "form", "select", "option", "button", "canvas", "applet", "portal",
]);

// At most ~4000 characters of attributes per tag; ReDoS-safe because the
// quoted-string alternatives consume their whole string atomically.
const TAG_RE = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)((?:"[^"]*"|'[^']*'|[^"'<>])*?)\s*(\/?)>/;
const ATTR_RE = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function parseAttrs(attrText: string): Map<string, string> {
  const attrs = new Map<string, string>();
  ATTR_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_RE.exec(attrText)) !== null) {
    const name = match[1].toLowerCase();
    const rawValue = match[2] ?? match[3] ?? match[4] ?? "";
    attrs.set(name, decodeHtmlEntities(rawValue).trim());
  }
  return attrs;
}

function cleanAttrValue(value: string): string {
  return value.replace(CONTROL_CHARS, "").trim();
}

function safeLinkHref(value: string): string | null {
  const cleaned = cleanAttrValue(value);
  if (!cleaned) return null;
  if (cleaned.startsWith("#")) return cleaned;
  if (cleaned.startsWith("/") && !cleaned.startsWith("//")) return cleaned;
  try {
    const url = new URL(cleaned);
    if (url.protocol === "http:" || url.protocol === "https:" || url.protocol === "mailto:") {
      return url.href;
    }
  } catch {
    // fall through — invalid/unsupported scheme
  }
  return null;
}

function safeImageSrc(value: string): string | null {
  const cleaned = cleanAttrValue(value);
  if (!cleaned) return null;
  if (cleaned.startsWith("/") && !cleaned.startsWith("//")) return cleaned;
  try {
    const url = new URL(cleaned);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    // fall through — invalid/unsupported scheme
  }
  return null;
}

function buildOpenTag(name: string, attrText: string): string | null {
  if (name === "br" || name === "hr") return `<${name} />`;
  const attrs = parseAttrs(attrText);

  if (name === "img") {
    const src = safeImageSrc(attrs.get("src") ?? "");
    if (!src) return null;
    let out = `<img src="${escapeAttr(src)}" alt="${escapeAttr(attrs.get("alt") ?? "")}" loading="lazy"`;
    const title = attrs.get("title");
    if (title) out += ` title="${escapeAttr(title)}"`;
    const width = /^\d{1,4}$/.test(attrs.get("width") ?? "") ? attrs.get("width") : null;
    const height = /^\d{1,4}$/.test(attrs.get("height") ?? "") ? attrs.get("height") : null;
    if (width) out += ` width="${width}"`;
    if (height) out += ` height="${height}"`;
    return `${out} />`;
  }

  if (name === "a") {
    const href = safeLinkHref(attrs.get("href") ?? "");
    if (!href) return "<a>";
    let out = `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer nofollow"`;
    const title = attrs.get("title");
    if (title) out += ` title="${escapeAttr(title)}"`;
    return `${out}>`;
  }

  if (name === "th" || name === "td") {
    let out = `<${name}`;
    for (const spanKey of ["colspan", "rowspan"] as const) {
      const span = attrs.get(spanKey) ?? "";
      if (/^\d{1,2}$/.test(span)) out += ` ${spanKey}="${span}"`;
    }
    return `${out}>`;
  }

  if (name === "code") {
    const cls = attrs.get("class") ?? "";
    if (/^language-[a-z0-9-]{1,30}$/i.test(cls)) {
      return `<code class="${cls.toLowerCase()}">`;
    }
    return "<code>";
  }

  return `<${name}>`;
}

/** Skip the body of a dropped element, honoring nesting of the same tag. */
function skipElementBody(input: string, lowerInput: string, from: number, tagName: string): number {
  let depth = 1;
  let cursor = from;
  const openNeedle = `<${tagName}`;
  const closeNeedle = `</${tagName}`;
  while (cursor < input.length) {
    const nextClose = lowerInput.indexOf(closeNeedle, cursor);
    if (nextClose === -1) return input.length;
    const openIdx = lowerInput.indexOf(openNeedle, cursor);
    if (openIdx !== -1 && openIdx < nextClose) {
      // Ignore `<tagname-something>` false positives: require a boundary char.
      const after = lowerInput[openIdx + openNeedle.length];
      if (after === ">" || after === " " || after === "\t" || after === "\n" || after === "\r" || after === "/") {
        depth++;
      }
      cursor = openIdx + openNeedle.length;
      continue;
    }
    const gt = input.indexOf(">", nextClose);
    if (gt === -1) return input.length;
    depth--;
    cursor = gt + 1;
    if (depth <= 0) return cursor;
  }
  return input.length;
}

/**
 * Sanitize untrusted HTML with a strict allowlist. Safe for rendering via
 * `dangerouslySetInnerHTML` (blog reader + editor preview).
 */
export function sanitizeBlogHtml(input: string): string {
  if (!input || typeof input !== "string") return "";
  const source = input.replace(/\u0000/g, "");
  let out = "";
  let i = 0;

  while (i < source.length) {
    const ch = source[i];
    if (ch !== "<") {
      out += ch;
      i++;
      continue;
    }

    // Comments, doctype, CDATA, processing instructions — drop completely.
    if (source.startsWith("<!--", i)) {
      const end = source.indexOf("-->", i + 4);
      i = end === -1 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith("<!", i) || source.startsWith("<?", i)) {
      const end = source.indexOf(">", i + 2);
      i = end === -1 ? source.length : end + 1;
      continue;
    }

    const match = TAG_RE.exec(source.slice(i));
    if (!match) {
      out += "&lt;";
      i++;
      continue;
    }

    const [full, closing, rawName, attrText, selfClosing] = match;
    const name = rawName.toLowerCase();
    const isClosing = closing === "/";
    const isSelfClosing = selfClosing === "/" || VOID_TAGS.has(name);

    if (DROP_WITH_CONTENT.has(name)) {
      i += full.length;
      if (!isClosing && !isSelfClosing) {
        i = skipElementBody(source, source.toLowerCase(), i, name);
      }
      continue;
    }

    if (!ALLOWED_TAGS.has(name)) {
      // Unknown tag: drop markup, keep its text content.
      i += full.length;
      continue;
    }

    if (isClosing) {
      if (!VOID_TAGS.has(name)) out += `</${name}>`;
      i += full.length;
      continue;
    }

    const openTag = buildOpenTag(name, attrText);
    if (openTag) out += openTag;
    i += full.length;
  }

  return out;
}
