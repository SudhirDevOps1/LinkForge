// =============================================================================
// 🔗 Link Patch Builder — shared by dashboard & public REST API v1
// -----------------------------------------------------------------------------
// Normalises nullable text fields (thumbnailUrl, badge) and date fields
// (scheduledAt, expiresAt) before handing a safe Drizzle update patch.
// Pure function → unit-testable without a database.
// =============================================================================

const DATE_KEYS = new Set(["scheduledAt", "expiresAt"]);
const NULLABLE_TEXT_KEYS = new Set(["thumbnailUrl", "badge", "shortCode"]);

/** Parse an optional date value: ""/null/invalid → null, undefined → undefined. */
export function toNullableDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === "" || value === null) return null;
  const d = value instanceof Date ? value : new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Convert validated link update input into a DB update patch.
 * - Date fields: "" / null / invalid → null, otherwise Date instance
 * - Nullable text fields: "" / null → null
 * - Always stamps `updatedAt`
 */
export function buildLinkPatch(
  input: Record<string, unknown>,
  now: Date = new Date(),
): Record<string, unknown> {
  const patch: Record<string, unknown> = { updatedAt: now };

  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;

    if (DATE_KEYS.has(key)) {
      patch[key] = toNullableDate(value) ?? null;
    } else if (NULLABLE_TEXT_KEYS.has(key)) {
      patch[key] = value === "" || value === null ? null : value;
    } else {
      patch[key] = value;
    }
  }

  return patch;
}
