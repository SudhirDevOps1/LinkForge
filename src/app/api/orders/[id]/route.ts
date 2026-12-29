// 🛒 /api/orders/[id] — Owner-only status update (PATCH) / delete (DELETE)
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { orders } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "orders:write", 30);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;

  const input = parseOrThrow(patchSchema, await req.json().catch(() => ({})));
  const patch: Record<string, unknown> = {};
  if (input.status !== undefined) {
    patch.status = input.status;
    if (input.status === "paid") patch.paidAt = new Date();
  }

  const [updated] = await db
    .update(orders)
    .set(patch)
    .where(and(eq(orders.id, id), eq(orders.profileId, profile.id)))
    .returning();
  if (!updated) throw new ApiError(404, "Order not found");
  return json({ order: updated });
});

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "orders:write", 30);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;

  const [deleted] = await db
    .delete(orders)
    .where(and(eq(orders.id, id), eq(orders.profileId, profile.id)))
    .returning({ id: orders.id });
  if (!deleted) throw new ApiError(404, "Order not found");
  return json({ ok: true });
});
