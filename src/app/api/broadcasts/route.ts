// 📣 /api/broadcasts — Owner-only newsletter campaign drafts
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { broadcasts } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const createBroadcastSchema = z.object({
  subject: z.string().trim().min(2).max(160),
  bodyMarkdown: z.string().trim().min(5).max(50_000),
});

export const GET = handle(async () => {
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const rows = await db
    .select()
    .from(broadcasts)
    .where(eq(broadcasts.profileId, profile.id))
    .orderBy(desc(broadcasts.createdAt))
    .limit(50);

  return json({ broadcasts: rows });
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "broadcasts:create", 20);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const input = parseOrThrow(createBroadcastSchema, await req.json().catch(() => ({})));
  const [created] = await db
    .insert(broadcasts)
    .values({
      id: crypto.randomUUID(),
      profileId: profile.id,
      subject: input.subject,
      bodyMarkdown: input.bodyMarkdown,
      status: "draft",
    })
    .returning();

  return json({ broadcast: created }, { status: 201 });
});
