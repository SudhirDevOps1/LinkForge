// 🎟️ /api/coupons — Owner-only discount coupon management
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { coupons } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3)
    .max(32)
    .regex(/^[A-Z0-9_-]+$/, "Code must be letters, numbers, hyphens, or underscores"),
  discountType: z.enum(["percent", "flat"]).default("percent"),
  discountValue: z.number().int().min(1).max(1_000_000),
  maxUses: z.number().int().min(1).max(1_000_000).nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const GET = handle(async () => {
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const rows = await db
    .select()
    .from(coupons)
    .where(eq(coupons.profileId, profile.id))
    .orderBy(desc(coupons.createdAt));

  return json({ coupons: rows });
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "coupons:write", 30);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const input = parseOrThrow(createCouponSchema, await req.json().catch(() => ({})));
  if (input.discountType === "percent" && input.discountValue > 100) {
    throw new ApiError(400, "Percent discount cannot exceed 100");
  }

  const [created] = await db
    .insert(coupons)
    .values({
      id: crypto.randomUUID(),
      profileId: profile.id,
      code: input.code,
      discountType: input.discountType,
      discountValue: input.discountValue,
      maxUses: input.maxUses ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      isActive: input.isActive,
    })
    .returning();

  return json({ coupon: created }, { status: 201 });
});
