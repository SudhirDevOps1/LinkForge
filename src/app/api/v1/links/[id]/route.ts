// 🌐 /api/v1/links/[id] — REST API v1: GET (read) / PATCH (update) / DELETE
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { links } from "@/db/schema";
import { guardV1 } from "@/lib/api-key-auth";
import { serializeV1Link, v1Options } from "@/lib/api-v1";
import { json, parseOrThrow } from "@/lib/api";
import { buildLinkPatch } from "@/lib/link-patch";
import { linkUpdateSchema } from "@/lib/validations";

type Ctx = { params: Promise<{ id: string }> };

export const OPTIONS = (req: Request) => v1Options(req);

export const GET = async (req: Request, ctx: Ctx) => {
  const g = await guardV1(req);
  if ("error" in g) return g.error;

  const { id } = await ctx.params;
  const [row] = await db
    .select()
    .from(links)
    .where(and(eq(links.id, id), eq(links.profileId, g.ctx.profile.id)))
    .limit(1);

  if (!row) {
    return json({ error: "Link not found" }, { status: 404, headers: g.headers });
  }
  return json({ link: serializeV1Link(row) }, { headers: g.headers });
};

export const PATCH = async (req: Request, ctx: Ctx) => {
  const g = await guardV1(req);
  if ("error" in g) return g.error;

  const { id } = await ctx.params;
  let input;
  try {
    input = parseOrThrow(linkUpdateSchema, await req.json().catch(() => ({})));
  } catch (err) {
    const message = (err as Error).message || "Invalid link payload";
    return json({ error: message }, { status: 400, headers: g.headers });
  }

  const patch = buildLinkPatch(input);
  const [updated] = await db
    .update(links)
    .set(patch)
    .where(and(eq(links.id, id), eq(links.profileId, g.ctx.profile.id)))
    .returning();

  if (!updated) {
    return json({ error: "Link not found" }, { status: 404, headers: g.headers });
  }
  return json({ link: serializeV1Link(updated) }, { headers: g.headers });
};

export const DELETE = async (req: Request, ctx: Ctx) => {
  const g = await guardV1(req);
  if ("error" in g) return g.error;

  const { id } = await ctx.params;
  const [deleted] = await db
    .delete(links)
    .where(and(eq(links.id, id), eq(links.profileId, g.ctx.profile.id)))
    .returning({ id: links.id });

  if (!deleted) {
    return json({ error: "Link not found" }, { status: 404, headers: g.headers });
  }
  return json({ ok: true, id: deleted.id }, { headers: g.headers });
};
