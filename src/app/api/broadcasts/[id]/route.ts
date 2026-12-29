// 📣 /api/broadcasts/[id] — Owner-only edit (PATCH) / delete (DELETE)
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { broadcasts } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const patchSchema = z.object({
  subject: z.string().trim().min(2).max(160).optional(),
  bodyMarkdown: z.string().trim().min(5).max(50_000).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "broadcasts:write", 20);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;

  const input = parseOrThrow(patchSchema, await req.json().catch(() => ({})));
  const patch: Record<string, unknown> = {};
  if (input.subject !== undefined) patch.subject = input.subject;
  if (input.bodyMarkdown !== undefined) patch.bodyMarkdown = input.bodyMarkdown;

  const [updated] = await db
    .update(broadcasts)
    .set(patch)
    .where(and(eq(broadcasts.id, id), eq(broadcasts.profileId, profile.id)))
    .returning();
  if (!updated) throw new ApiError(404, "Broadcast not found");
  return json({ broadcast: updated });
});

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "broadcasts:write", 20);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;

  const [deleted] = await db
    .delete(broadcasts)
    .where(and(eq(broadcasts.id, id), eq(broadcasts.profileId, profile.id)))
    .returning({ id: broadcasts.id });
  if (!deleted) throw new ApiError(404, "Broadcast not found");
  return json({ ok: true });
});
