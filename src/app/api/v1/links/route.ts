// 🌐 /api/v1/links — third-party REST API
// GET: links list (?active=true|false) | POST: naya link create (Bearer lfk_... key se)
import { and, asc, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { links } from "@/db/schema";
import { guardV1 } from "@/lib/api-key-auth";
import { serializeV1Link, v1Options } from "@/lib/api-v1";
import { json, parseOrThrow } from "@/lib/api";
import { toNullableDate } from "@/lib/link-patch";
import { linkCreateSchema } from "@/lib/validations";

export const OPTIONS = (req: Request) => v1Options(req);

export const GET = async (req: Request) => {
  const g = await guardV1(req);
  if ("error" in g) return g.error;

  const activeParam = new URL(req.url).searchParams.get("active");
  const conditions = [eq(links.profileId, g.ctx.profile.id)];
  if (activeParam === "true") conditions.push(eq(links.isActive, true));
  else if (activeParam === "false") conditions.push(eq(links.isActive, false));

  const rows = await db
    .select()
    .from(links)
    .where(and(...conditions))
    .orderBy(asc(links.position));

  return json(
    { links: rows.map(serializeV1Link) },
    { headers: g.headers },
  );
};

export const POST = async (req: Request) => {
  const g = await guardV1(req);
  if ("error" in g) return g.error;

  let input;
  try {
    input = parseOrThrow(linkCreateSchema, await req.json().catch(() => ({})));
  } catch {
    return json(
      { error: "Invalid link payload" },
      { status: 400, headers: g.headers },
    );
  }

  const [agg] = await db
    .select({ max: max(links.position) })
    .from(links)
    .where(eq(links.profileId, g.ctx.profile.id));

  const [created] = await db
    .insert(links)
    .values({
      id: crypto.randomUUID(),
      profileId: g.ctx.profile.id,
      title: input.title,
      url: input.url,
      description: input.description ?? "",
      icon: input.icon ?? "link",
      type: input.type ?? "link",
      size: input.size ?? "standard",
      badge: input.badge ?? null,
      thumbnailUrl: input.thumbnailUrl ?? null,
      isPinned: input.isPinned ?? false,
      isSpotlight: input.isSpotlight ?? false,
      scheduledAt: toNullableDate(input.scheduledAt) ?? null,
      expiresAt: toNullableDate(input.expiresAt) ?? null,
      shortCode: input.shortCode || null,
      routingRules: input.routingRules ?? null,
      position: (agg?.max ?? -1) + 1,
    })
    .returning();

  return json({ link: serializeV1Link(created) }, { status: 201, headers: g.headers });
};
