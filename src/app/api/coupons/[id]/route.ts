// 🎟️ /api/coupons/[id] — Owner-only update / delete coupon
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  maxUses: z.number().int().min(1).max(1_000_000).nullable().optional(),
  expiresAt: z.string().nullable().optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "coupons:write", 30);
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;
  const input = parseOrThrow(patchSchema, await req.json().catch(() => ({})));

  const patch: Record<string, unknown> = {};
  if (input.isActive !== undefined) patch.isActive = input.isActive;
  if (input.maxUses !== undefined) patch.maxUses = input.maxUses;
  if (input.expiresAt !== undefined) patch.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

  const [updated] = await db
    .update(coupons)
    .set(patch)
    .where(and(eq(coupons.id, id), eq(coupons.profileId, profile.id)))
    .returning();
  if (!updated) throw new ApiError(404, "Coupon not found");
  return json({ coupon: updated });
});

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "coupons:write", 30);
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;
  const [deleted] = await db
    .delete(coupons)
    .where(and(eq(coupons.id, id), eq(coupons.profileId, profile.id)))
    .returning({ id: coupons.id });
  if (!deleted) throw new ApiError(404, "Coupon not found");
  return json({ ok: true });
});
