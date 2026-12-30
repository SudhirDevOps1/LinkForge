// =============================================================================
// 🧾 HTML/XML text helpers — single-pass entity decoding + tag stripping
// -----------------------------------------------------------------------------
// - `decodeHtmlEntities` decodes in ONE pass so `&amp;lt;` becomes `&lt;`
//   (never `<`), avoiding double-unescaping vulnerabilities.
// - `stripHtmlTags` is a character scanner (not a regex replace), so nested
//   obfuscation such as `<scr<script>ipt>` can never leave a `<script` fragment.
// Browser + server safe (no Node built-ins).
// =============================================================================

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  laquo: "«",
  raquo: "»",
  copy: "©",
  reg: "®",
  trade: "™",
};

const ENTITY_RE = /&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]{1,31});/g;

function fromCodePointSafe(codePoint: number): string | null {
  // Reject control chars, surrogates, and out-of-range code points.
  if (!Number.isFinite(codePoint) || codePoint < 0x20 || codePoint > 0x10ffff) return null;
  if (codePoint >= 0xd800 && codePoint <= 0xdfff) return null;
  try {
    return String.fromCodePoint(codePoint);
  } catch {
    return null;
  }
}

/** Single-pass decode of common named + numeric HTML entities. */
export function decodeHtmlEntities(input: string): string {
  if (!input) return "";
  return input
    .replace(ENTITY_RE, (match, entity: string) => {
      if (entity[0] === "#") {
        const isHex = entity[1] === "x" || entity[1] === "X";
        const codePoint = Number.parseInt(isHex ? entity.slice(2) : entity.slice(1), isHex ? 16 : 10);
        const decoded = fromCodePointSafe(codePoint);
        return decoded ?? match;
      }
      const named = NAMED_ENTITIES[entity.toLowerCase()];
      return named ?? match;
    });
}

/**
 * Remove HTML/XML tags with a character scanner. Every `<` opens a tag state
 * and is dropped together with everything up to the matching `>`; text outside
 * tags is preserved. No regex-based tag stripping means obfuscated/nested tags
 * cannot reconstruct a live tag.
 */
export function stripHtmlTags(input: string): string {
  if (!input) return "";
  let out = "";
  let tagDepth = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === "<") {
      const next = input[i + 1] ?? "";
      // Only treat "<" as a tag start when it looks like markup; plain text
      // such as "Price < 100" keeps its literal "<".
      if (/[a-zA-Z/!?]/.test(next)) {
        tagDepth++;
        continue;
      }
      if (tagDepth === 0) out += ch;
      continue;
    }
    if (ch === ">" && tagDepth > 0) {
      tagDepth--;
      continue;
    }
    if (tagDepth === 0) out += ch;
  }
  return out;
}

/** Decode entities, strip tags, and collapse whitespace into plain text. */
export function htmlToPlainText(input: string): string {
  if (!input) return "";
  const decoded = decodeHtmlEntities(input);
  return stripHtmlTags(decoded).replace(/\s+/g, " ").trim();
}
