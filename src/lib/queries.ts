// =============================================================================
// 🔍 Shared bio-page queries — public page aur custom-domain page dono use
// =============================================================================
import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { links, profiles, type Link, type Profile } from "@/db/schema";

export interface BioBundle {
  profile: Profile;
  links: Link[];
}

function isMissingSchemaError(err: unknown): boolean {
  const parts: string[] = [];
  let current: unknown = err;
  for (let i = 0; i < 4 && current; i++) {
    const e = current as { message?: string; code?: string; cause?: unknown };
    if (e.message) parts.push(e.message);
    if (e.code) parts.push(e.code);
    parts.push(String(current));
    current = e.cause;
  }
  const msg = parts.join(" ").toLowerCase();
  return (
    msg.includes("does not exist") ||
    msg.includes("column") ||
    msg.includes("relation") ||
    msg.includes("no such column") ||
    msg.includes("no such table") ||
    msg.includes("sqlite_error") ||
    msg.includes("undefined_column") ||
    msg.includes("undefined_table") ||
    msg.includes("42703") ||
    msg.includes("42p01")
  );
}

async function fetchBio(whereCol: "slug" | "customDomain", value: string): Promise<BioBundle | null> {
  const normalized = value.toLowerCase().trim();
  const [profile] = await db
    .select()
    .from(profiles)
    .where(whereCol === "slug" ? eq(profiles.slug, normalized) : eq(profiles.customDomain, normalized))
    .limit(1);
  if (!profile) return null;
  const profileLinks = await db
    .select()
    .from(links)
    .where(eq(links.profileId, profile.id))
    .orderBy(asc(links.position));
  return { profile, links: profileLinks };
}

// React `cache()` — ek hi request me generateMetadata() + page component dono
// se call hone par DB query sirf ek baar chalti hai.
export const getBioBySlug = cache(async (slug: string): Promise<BioBundle | null> => {
  try {
    const { autoMigrate } = await import("@/db/auto-migrate");
    await autoMigrate().catch(() => {});
    return await fetchBio("slug", slug);
  } catch (err: unknown) {
    if (isMissingSchemaError(err)) {
      try {
        const { autoMigrate } = await import("@/db/auto-migrate");
        await autoMigrate(true);
        return await fetchBio("slug", slug);
      } catch (retryErr) {
        console.warn("[queries] auto-heal retry failed:", (retryErr as Error).message);
      }
    }
    throw err;
  }
});

export const getBioByDomain = cache(async (domain: string): Promise<BioBundle | null> => {
  try {
    const { autoMigrate } = await import("@/db/auto-migrate");
    await autoMigrate().catch(() => {});
    return await fetchBio("customDomain", domain);
  } catch (err: unknown) {
    if (isMissingSchemaError(err)) {
      try {
        const { autoMigrate } = await import("@/db/auto-migrate");
        await autoMigrate(true);
        return await fetchBio("customDomain", domain);
      } catch (retryErr) {
        console.warn("[queries] auto-heal retry failed:", (retryErr as Error).message);
      }
    }
    throw err;
  }
});
