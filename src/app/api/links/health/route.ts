// 🩺 POST /api/links/health — checks active web links for broken/redirecting URLs
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { links } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json, parseOrThrow } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { checkLinkBatch, isCheckableLinkUrl } from "@/lib/link-check";

const MAX_LINKS_PER_CHECK = 50;

const bodySchema = z.object({
  ids: z.array(z.string().min(1).max(64)).max(100).optional(),
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "links:health", 10);
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const input = parseOrThrow(bodySchema, await req.json().catch(() => ({})));

  const rows = await db
    .select({ id: links.id, url: links.url })
    .from(links)
    .where(eq(links.profileId, profile.id))
    .orderBy(asc(links.position));

  const wanted = input.ids ? new Set(input.ids) : null;
  const eligible = rows.filter(
    (l) => (!wanted || wanted.has(l.id)) && isCheckableLinkUrl(l.url),
  );
  const targets = eligible.slice(0, MAX_LINKS_PER_CHECK);
  const results = await checkLinkBatch(targets, { concurrency: 4, timeoutMs: 6_000 });

  return json({
    checked: results.length,
    skipped: rows.length - results.length,
    results,
  });
});
