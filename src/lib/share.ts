// =============================================================================
// 📤 Share URL helpers — resolve relative/public paths safely
// =============================================================================
import { safeHttpUrl } from "@/lib/url";

/**
 * Resolve a share target to an absolute http(s) URL.
 * - Absolute http(s) URLs are normalized through `safeHttpUrl`.
 * - Root-relative paths (`/slug`) are resolved against `origin`.
 * - Anything else (javascript:, data:, empty, malformed) returns "".
 */
export function resolveShareUrl(
  raw: string | null | undefined,
  origin?: string | null,
): string {
  const value = (raw ?? "").trim();
  if (!value) return "";

  const absolute = safeHttpUrl(value);
  if (absolute) return absolute;

  // Only same-origin root-relative paths; reject protocol-relative `//host`.
  if (value.startsWith("/") && !value.startsWith("//")) {
    const base = safeHttpUrl(origin);
    if (!base) return "";
    try {
      const resolved = new URL(value, base);
      if (resolved.origin !== new URL(base).origin) return "";
      return resolved.href;
    } catch {
      return "";
    }
  }

  return "";
}

/** Safe download filename stem (letters, numbers, hyphen, underscore). */
export function safeFileStem(name: string | null | undefined, fallback = "linkforge"): string {
  const stem = (name ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return stem || fallback;
}
