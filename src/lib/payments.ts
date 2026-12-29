// =============================================================================
// 💳 Payments, Coupons & Digital Fulfillment Helpers (Zero-Dependency)
// -----------------------------------------------------------------------------
// Pure, edge-friendly crypto utilities for:
//   - Razorpay webhook HMAC-SHA256 verification
//   - Stripe webhook timestamp + HMAC-SHA256 verification
//   - Coupon discount calculation (percent / flat, expiry, max uses)
//   - Expiring digital download tokens (SHA-256 hashed in DB)
// =============================================================================
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const DEFAULT_DOWNLOAD_TTL_HOURS = Number(process.env.DOWNLOAD_TOKEN_TTL_HOURS ?? 24);
export const MAX_ORDER_DOWNLOADS = Number(process.env.MAX_ORDER_DOWNLOADS ?? 5);

function safeCompareHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

/** Verify Razorpay webhook `X-Razorpay-Signature` header (HMAC-SHA256 hex). */
export function verifyRazorpaySignature(
  rawBody: string,
  signature: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  if (!rawBody || !signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeCompareHex(expected, signature.trim().toLowerCase());
}

/**
 * Verify Stripe webhook `Stripe-Signature` header (`t=<ts>,v1=<hex>`).
 * Rejects stale timestamps (> toleranceSec, default 300s) to prevent replay.
 */
export function verifyStripeSignature(
  rawBody: string,
  header: string | null | undefined,
  secret: string | null | undefined,
  toleranceSec = 300,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!rawBody || !header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim());
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of parts) {
    const [k, v] = part.split("=", 2);
    if (k === "t" && v) timestamp = v;
    else if (k === "v1" && v) signatures.push(v.toLowerCase());
  }
  if (!timestamp || signatures.length === 0) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > toleranceSec) return false;

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return signatures.some((sig) => safeCompareHex(expected, sig));
}

export interface CouponCandidate {
  code: string;
  discountType: string; // "percent" | "flat"
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | string | number | null;
  isActive: boolean;
}

export function applyCouponDiscount(
  baseAmountCents: number,
  coupon: CouponCandidate | null | undefined,
  now = new Date(),
): {
  valid: boolean;
  finalAmountCents: number;
  discountCents: number;
  reason?: string;
} {
  const safeBase = Math.max(0, Math.round(baseAmountCents));
  if (!coupon) return { valid: true, finalAmountCents: safeBase, discountCents: 0 };
  if (!coupon.isActive) {
    return { valid: false, finalAmountCents: safeBase, discountCents: 0, reason: "Coupon is inactive" };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) <= now) {
    return { valid: false, finalAmountCents: safeBase, discountCents: 0, reason: "Coupon has expired" };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, finalAmountCents: safeBase, discountCents: 0, reason: "Coupon usage limit reached" };
  }

  let discountCents = 0;
  if (coupon.discountType === "percent") {
    const pct = Math.min(Math.max(coupon.discountValue, 0), 100);
    discountCents = Math.round((safeBase * pct) / 100);
  } else {
    discountCents = Math.max(0, Math.round(coupon.discountValue));
  }
  discountCents = Math.min(discountCents, safeBase);
  return {
    valid: true,
    finalAmountCents: Math.max(0, safeBase - discountCents),
    discountCents,
  };
}

export function generateDownloadToken(): { rawToken: string; tokenHash: string; expiresAt: Date } {
  const rawToken = randomBytes(24).toString("hex");
  const tokenHash = hashDownloadToken(rawToken);
  const ttlHours = Number.isFinite(DEFAULT_DOWNLOAD_TTL_HOURS) && DEFAULT_DOWNLOAD_TTL_HOURS > 0
    ? DEFAULT_DOWNLOAD_TTL_HOURS
    : 24;
  const expiresAt = new Date(Date.now() + ttlHours * 3_600_000);
  return { rawToken, tokenHash, expiresAt };
}

export function hashDownloadToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function isDownloadAllowed(
  order: {
    status: string;
    downloadExpiresAt: Date | string | number | null;
    downloadCount: number;
  },
  maxDownloads = MAX_ORDER_DOWNLOADS,
  now = new Date(),
): { allowed: boolean; reason?: string } {
  if (order.status !== "paid") return { allowed: false, reason: "Order is not paid" };
  if (order.downloadExpiresAt && new Date(order.downloadExpiresAt) <= now) {
    return { allowed: false, reason: "Download link has expired" };
  }
  if (order.downloadCount >= maxDownloads) {
    return { allowed: false, reason: "Maximum download attempts reached" };
  }
  return { allowed: true };
}
