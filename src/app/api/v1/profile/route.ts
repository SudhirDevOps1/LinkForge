// 🌐 GET /api/v1/profile — public REST API (Bearer lfk_... key se)
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { links } from "@/db/schema";
import { guardV1 } from "@/lib/api-key-auth";
import { v1Options } from "@/lib/api-v1";
import { json } from "@/lib/api";

export const OPTIONS = (req: Request) => v1Options(req);

export const GET = async (req: Request) => {
  const g = await guardV1(req);
  if ("error" in g) return g.error;

  const [linkCount] = await db
    .select({ count: count() })
    .from(links)
    .where(eq(links.profileId, g.ctx.profile.id));

  return json(
    {
      profile: {
        slug: g.ctx.profile.slug,
        displayName: g.ctx.profile.displayName,
        bio: g.ctx.profile.bio,
        avatarUrl: g.ctx.profile.avatarUrl,
        theme: g.ctx.profile.theme,
        layout: g.ctx.profile.layout,
        seoTitle: g.ctx.profile.seoTitle,
        seoDescription: g.ctx.profile.seoDescription,
        isPublished: g.ctx.profile.isPublished,
        linkCount: linkCount?.count ?? 0,
      },
    },
    { headers: g.headers },
  );
};
