import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  applyCouponDiscount,
  generateDownloadToken,
  hashDownloadToken,
  isDownloadAllowed,
  verifyRazorpaySignature,
  verifyStripeSignature,
} from "@/lib/payments";

describe("Razorpay webhook verification", () => {
  it("accepts valid HMAC-SHA256 signature and rejects tampered body", () => {
    const secret = "rzp_test_secret_123";
    const body = JSON.stringify({ event: "payment.captured", id: "evt_1" });
    const sig = createHmac("sha256", secret).update(body).digest("hex");

    expect(verifyRazorpaySignature(body, sig, secret)).toBe(true);
    expect(verifyRazorpaySignature(`${body} `, sig, secret)).toBe(false);
    expect(verifyRazorpaySignature(body, "deadbeef", secret)).toBe(false);
    expect(verifyRazorpaySignature(body, sig, undefined)).toBe(false);
  });
});

describe("Stripe webhook verification", () => {
  it("accepts valid signature within tolerance and rejects stale timestamps", () => {
    const secret = "whsec_test_456";
    const body = JSON.stringify({ type: "checkout.session.completed" });
    const now = 1_700_000_000;
    const validSig = createHmac("sha256", secret).update(`${now}.${body}`).digest("hex");
    const header = `t=${now},v1=${validSig}`;

    expect(verifyStripeSignature(body, header, secret, 300, now + 100)).toBe(true);
    expect(verifyStripeSignature(body, header, secret, 300, now + 400)).toBe(false);
    expect(verifyStripeSignature(`${body}!`, header, secret, 300, now)).toBe(false);
  });
});

describe("coupon discount logic", () => {
  it("calculates percent and flat discounts safely", () => {
    expect(
      applyCouponDiscount(10000, {
        code: "SAVE25",
        discountType: "percent",
        discountValue: 25,
        maxUses: 10,
        usedCount: 2,
        expiresAt: null,
        isActive: true,
      }),
    ).toEqual({ valid: true, finalAmountCents: 7500, discountCents: 2500 });

    expect(
      applyCouponDiscount(500, {
        code: "FLAT999",
        discountType: "flat",
        discountValue: 999,
        maxUses: null,
        usedCount: 0,
        expiresAt: null,
        isActive: true,
      }),
    ).toEqual({ valid: true, finalAmountCents: 0, discountCents: 500 });
  });

  it("rejects inactive, expired, and maxed-out coupons", () => {
    const base = {
      code: "OLD",
      discountType: "percent",
      discountValue: 10,
      maxUses: 5,
      usedCount: 5,
      expiresAt: null,
      isActive: true,
    };
    expect(applyCouponDiscount(1000, base).valid).toBe(false);
    expect(applyCouponDiscount(1000, { ...base, usedCount: 0, isActive: false }).valid).toBe(false);
    expect(
      applyCouponDiscount(1000, { ...base, usedCount: 0, expiresAt: new Date(Date.now() - 60_000) }).valid,
    ).toBe(false);
  });
});

describe("digital download tokens", () => {
  it("hashes tokens deterministically and enforces paid/expiry/limit rules", () => {
    const { rawToken, tokenHash, expiresAt } = generateDownloadToken();
    expect(hashDownloadToken(rawToken)).toBe(tokenHash);
    expect(isDownloadAllowed({ status: "paid", downloadExpiresAt: expiresAt, downloadCount: 0 }).allowed).toBe(true);
    expect(isDownloadAllowed({ status: "pending", downloadExpiresAt: expiresAt, downloadCount: 0 }).allowed).toBe(false);
    expect(isDownloadAllowed({ status: "paid", downloadExpiresAt: new Date(Date.now() - 1000), downloadCount: 0 }).allowed).toBe(false);
    expect(isDownloadAllowed({ status: "paid", downloadExpiresAt: expiresAt, downloadCount: 5 }, 5).allowed).toBe(false);
  });
});
