// =============================================================================
// 🔌 API Key Authentication — public REST API v1 ke liye
// Authorization: Bearer lfk_... header verify karta hai (SHA-256 hash match).
// =============================================================================
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys, profiles, users, type ApiKey, type Profile, type User } from "@/db/schema";
import { json } from "@/lib/api";
import { v1CorsHeaders } from "@/lib/api-v1";
import { sha256Hex } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";

export interface ApiKeyContext {
  user: User;
  profile: Profile;
  apiKey: ApiKey;
}

export async function authenticateApiKey(req: Request): Promise<ApiKeyContext | null> {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(lfk_[a-f0-9]{48})$/i.exec(header.trim());
  if (!match) return null;
  const keyHash = sha256Hex(match[1]);
  const [key] = await db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.keyHash, keyHash))
    .limit(1);
  if (!key || key.revokedAt) return null;
  const [user] = await db.select().from(users).where(eq(users.id, key.userId)).limit(1);
  if (!user) return null;
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);
  if (!profile) return null;

  // lastUsedAt touch (non-blocking best effort)
  void db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, key.id))
    .then(() => undefined)
    .catch(() => undefined);

  return { user, profile, apiKey: key };
}

export type V1GuardResult =
  | { ctx: ApiKeyContext; headers: Record<string, string> }
  | { error: Response };

/**
 * Authenticate + rate-limit a public API v1 request.
 * Adds standard X-RateLimit-* headers on success and Retry-After on 429.
 */
export async function guardV1(
  req: Request,
  opts?: { limit?: number },
): Promise<V1GuardResult> {
  const origin = req.headers.get("origin");
  const ctx = await authenticateApiKey(req);
  if (!ctx) {
    return {
      error: json(
        { error: "Invalid or missing API key" },
        { status: 401, headers: v1CorsHeaders(undefined, origin) },
      ),
    };
  }

  const limit = opts?.limit ?? 60;
  const rl = await rateLimit(`v1:${ctx.apiKey.prefix}`, limit);
  const headers = v1CorsHeaders(
    {
      "X-RateLimit-Limit": String(limit),
      "X-RateLimit-Remaining": String(Math.max(0, rl.remaining)),
      "X-RateLimit-Reset": String(Math.ceil(rl.resetAt / 1000)),
    },
    origin,
  );

  if (!rl.success) {
    return {
      error: json(
        { error: "Rate limited", retryAfter: rl.retryAfterSeconds },
        {
          status: 429,
          headers: { ...headers, "Retry-After": String(rl.retryAfterSeconds) },
        },
      ),
    };
  }

  return { ctx, headers };
}
