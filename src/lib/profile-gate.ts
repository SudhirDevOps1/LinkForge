// =============================================================================
// 🔒 Profile Password Gate — signed unlock cookie helpers
// -----------------------------------------------------------------------------
// Pehle cookie sirf `"1"` thi — koi bhi `pf_unlock_<profileId>=1` set karke
// password-protected profile bypass kar sakta tha. Ab cookie me
// `<expiryMs>.<hmac-sha256>` hota hai jo sirf server generate kar sakta hai.
// =============================================================================
import { createHmac } from "crypto";
import { safeEqualHex } from "@/lib/crypto";

const UNLOCK_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function gateSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.BETTER_AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    "linkforge-profile-gate-dev-secret"
  );
}

function sign(profileId: string, expiresAt: number): string {
  return createHmac("sha256", gateSecret())
    .update(`${profileId}:${expiresAt}`)
    .digest("hex");
}

/** Naya signed unlock token banata hai (cookie value + expiry). */
export function createProfileUnlockToken(profileId: string): {
  value: string;
  expiresAt: Date;
  maxAgeSeconds: number;
} {
  const expiresAt = Date.now() + UNLOCK_TTL_MS;
  return {
    value: `${expiresAt}.${sign(profileId, expiresAt)}`,
    expiresAt: new Date(expiresAt),
    maxAgeSeconds: Math.floor(UNLOCK_TTL_MS / 1000),
  };
}

/** Cookie value ko verify karta hai (signature + expiry, timing-safe). */
export function verifyProfileUnlockToken(
  profileId: string,
  cookieValue: string | undefined | null,
): boolean {
  if (!cookieValue) return false;
  const dot = cookieValue.indexOf(".");
  if (dot <= 0) return false;
  const expStr = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  return safeEqualHex(sig, sign(profileId, expiresAt));
}

export function profileUnlockCookieName(profileId: string): string {
  return `pf_unlock_${profileId}`;
}
