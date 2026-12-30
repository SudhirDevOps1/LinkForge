// =============================================================================
// 🔗 URL helpers — parse first, never substring-match raw URL strings
// -----------------------------------------------------------------------------
// Security-sensitive host checks must parse the URL and compare the hostname
// against an explicit allowlist (`host === domain` or `host.endsWith("." + domain)`).
// Raw-string checks like `url.includes("example.com")` are bypassable with
// `https://evil.example/example.com` and are also flagged by CodeQL.
// Browser + server safe (no Node built-ins).
// =============================================================================

/** Parse a URL safely; returns null for empty/invalid input. */
export function parseUrl(raw: string | null | undefined, base?: string): URL | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return base ? new URL(trimmed, base) : new URL(trimmed);
  } catch {
    return null;
  }
}

/** Lower-cased hostname without a trailing dot — empty string if unparseable. */
export function getUrlHostname(raw: string | null | undefined): string {
  const parsed = parseUrl(raw);
  if (!parsed) return "";
  return parsed.hostname.toLowerCase().replace(/\.$/, "");
}

/**
 * True when `hostname` is exactly one of `allowedDomains` or a subdomain of one
 * (e.g. `www.youtube.com` vs `youtube.com`, but never `evil-youtube.com`).
 * Callers pass literal allowlists; user input is never part of the domain list.
 */
export function hostMatches(hostname: string, allowedDomains: readonly string[]): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return false;
  for (const domain of allowedDomains) {
    const d = domain.trim().toLowerCase().replace(/^\.+/, "").replace(/\.$/, "");
    if (!d) continue;
    if (host === d) return true;
    if (host.endsWith("." + d)) return true;
  }
  return false;
}

/** Parse `raw` and check that its hostname matches the allowlist (http/https only). */
export function urlMatchesHost(raw: string | null | undefined, allowedDomains: readonly string[]): boolean {
  const parsed = parseUrl(raw);
  if (!parsed) return false;
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  return hostMatches(parsed.hostname, allowedDomains);
}

/**
 * Returns the normalized href when `raw` is a valid http(s) URL, otherwise null.
 * Use before wiring user-provided URLs into `<img src>`, iframes, or redirects.
 */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  const parsed = parseUrl(raw);
  if (!parsed) return null;
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return parsed.href;
}

export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  return safeHttpUrl(raw) !== null;
}

/** Common platform host allowlists used for brand/icon detection. */
export const PLATFORM_HOSTS = {
  youtube: ["youtube.com", "youtu.be", "youtube-nocookie.com"],
  github: ["github.com", "githubusercontent.com"],
  instagram: ["instagram.com"],
  linkedin: ["linkedin.com"],
  telegram: ["t.me", "telegram.me", "telegram.org"],
  gmail: ["mail.google.com", "gmail.com"],
  facebook: ["facebook.com", "fb.com"],
  whatsapp: ["wa.me", "whatsapp.com"],
  discord: ["discord.com", "discord.gg", "discordapp.com"],
  spotify: ["spotify.com"],
  x: ["x.com", "twitter.com"],
  twitch: ["twitch.tv"],
  substack: ["substack.com"],
  medium: ["medium.com"],
  reddit: ["reddit.com", "redd.it"],
  figma: ["figma.com"],
  calendly: ["calendly.com", "cal.com"],
  slack: ["hooks.slack.com"],
  googleScript: ["script.google.com"],
  stoat: ["stoat.chat", "revolt.chat"],
} as const satisfies Record<string, readonly string[]>;
