// =============================================================================
// 🌐 Public REST API v1 — pure serializers & CORS helpers
// -----------------------------------------------------------------------------
// No database imports here so these helpers are unit-testable in isolation.
// =============================================================================
import type { Link } from "@/db/schema";

function isoOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const d = value instanceof Date ? value : new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Stable, documented JSON shape for a link returned by /api/v1/links`. */
export function serializeV1Link(l: Link) {
  return {
    id: l.id,
    title: l.title,
    url: l.url,
    description: l.description,
    icon: l.icon,
    type: l.type,
    size: l.size,
    badge: l.badge ?? null,
    thumbnailUrl: l.thumbnailUrl ?? null,
    isActive: l.isActive,
    isPinned: l.isPinned,
    isSpotlight: l.isSpotlight,
    position: l.position,
    scheduledAt: isoOrNull(l.scheduledAt),
    expiresAt: isoOrNull(l.expiresAt),
    shortCode: l.shortCode ?? null,
    routingRules: l.routingRules ?? null,
    createdAt: isoOrNull(l.createdAt),
    updatedAt: isoOrNull(l.updatedAt),
  };
}

/**
 * Resolve the CORS origin for public API v1.
 * - `API_CORS_ORIGINS=*` → wildcard
 * - comma-separated list → reflect the request origin only when allow-listed,
 *   otherwise fall back to the first configured origin (browser blocks mismatch).
 */
export function resolveV1CorsOrigin(requestOrigin?: string | null): string {
  const raw = process.env.API_CORS_ORIGINS?.trim() || "*";
  const allowed = raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if (allowed.length === 0 || allowed.includes("*")) return "*";
  if (requestOrigin && allowed.includes(requestOrigin)) return requestOrigin;
  return allowed[0] ?? "*";
}

/** CORS headers for the public v1 API. */
export function v1CorsHeaders(
  extra?: Record<string, string>,
  requestOrigin?: string | null,
): Record<string, string> {
  const origin = resolveV1CorsOrigin(requestOrigin);
  const headers: Record<string, string> = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
  };
  if (origin !== "*") headers.Vary = "Origin";
  if (extra) Object.assign(headers, extra);
  return headers;
}

export function v1Options(req?: Request) {
  return new Response(null, {
    status: 204,
    headers: v1CorsHeaders(undefined, req?.headers.get("origin")),
  });
}
