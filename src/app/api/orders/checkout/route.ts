// 🛒 POST /api/orders/checkout — Public storefront order creation
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { coupons, links, orders, profiles } from "@/db/schema";
import { ApiError, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { encryptEmail } from "@/lib/db-cipher";
import { applyCouponDiscount } from "@/lib/payments";

const checkoutSchema = z.object({
  slug: z.string().trim().min(1).max(100),
  linkId: z.string().uuid().optional(),
  bumpLinkId: z.string().uuid().optional(),
  buyerEmail: z.string().trim().toLowerCase().email().max(254),
  amountCents: z.number().int().min(0).max(100_000_000),
  currency: z.enum(["INR", "USD"]).default("INR"),
  provider: z.enum(["razorpay", "stripe", "upi"]).default("upi"),
  couponCode: z.string().trim().toUpperCase().max(32).optional(),
});

export const POST = handle(async (req: Request) => {
  await guardRateLimit(req, "orders:checkout", 20);
  await autoMigrate();
  const data = parseOrThrow(checkoutSchema, await req.json().catch(() => ({})));

  const [profile] = await db
    .select({ id: profiles.id, isPublished: profiles.isPublished, upiId: profiles.upiId, displayName: profiles.displayName })
    .from(profiles)
    .where(eq(profiles.slug, data.slug.toLowerCase()))
    .limit(1);
  if (!profile || !profile.isPublished) throw new ApiError(404, "Creator profile not found");

  if (data.linkId) {
    const [item] = await db
      .select({ id: links.id })
      .from(links)
      .where(and(eq(links.id, data.linkId), eq(links.profileId, profile.id)))
      .limit(1);
    if (!item) throw new ApiError(404, "Product link not found");
  }

  let appliedCouponCode: string | null = null;
  let finalAmountCents = data.amountCents;
  let discountCents = 0;

  if (data.couponCode) {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.profileId, profile.id), eq(coupons.code, data.couponCode)))
      .limit(1);
    if (!coupon) throw new ApiError(400, "Invalid coupon code");
    const calc = applyCouponDiscount(data.amountCents, coupon);
    if (!calc.valid) throw new ApiError(400, calc.reason || "Coupon cannot be applied");
    finalAmountCents = calc.finalAmountCents;
    discountCents = calc.discountCents;
    appliedCouponCode = coupon.code;
  }

  const orderId = crypto.randomUUID();
  const [created] = await db
    .insert(orders)
    .values({
      id: orderId,
      profileId: profile.id,
      linkId: data.linkId ?? null,
      bumpLinkId: data.bumpLinkId ?? null,
      buyerEmail: encryptEmail(data.buyerEmail),
      amountCents: finalAmountCents,
      currency: data.currency,
      status: "pending",
      provider: data.provider,
      providerOrderId: orderId,
      couponCode: appliedCouponCode,
    })
    .returning({
      id: orders.id,
      amountCents: orders.amountCents,
      currency: orders.currency,
      status: orders.status,
      provider: orders.provider,
      couponCode: orders.couponCode,
    });

  return json(
    {
      order: created,
      discountCents,
      upiPayee: data.provider === "upi" ? profile.upiId : undefined,
    },
    { status: 201 },
  );
});
