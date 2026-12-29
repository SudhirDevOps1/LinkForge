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

// React `cache()` — ek hi request me generateMetadata() + page component dono
// se call hone par DB query sirf ek baar chalti hai (pehle do baar chalti thi).
export const getBioBySlug = cache(async (slug: string): Promise<BioBundle | null> => {
  try {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.slug, slug.toLowerCase().trim()))
      .limit(1);
    if (!profile) return null;
    const profileLinks = await db
      .select()
      .from(links)
      .where(eq(links.profileId, profile.id))
      .orderBy(asc(links.position));
    return { profile, links: profileLinks };
  } catch (err: unknown) {
    const msg = (((err as Error)?.message || "") + " " + String(err)).toLowerCase();
    if (
      msg.includes("does not exist") ||
      msg.includes("column") ||
      msg.includes("relation") ||
      msg.includes("no such column") ||
      msg.includes("no such table") ||
      msg.includes("sqlite_error") ||
      msg.includes("undefined_column") ||
      msg.includes("undefined_table")
    ) {
      try {
        const { autoMigrate } = await import("@/db/auto-migrate");
        await autoMigrate(true);
        const [profile] = await db
          .select()
          .from(profiles)
          .where(eq(profiles.slug, slug.toLowerCase().trim()))
          .limit(1);
        if (!profile) return null;
        const profileLinks = await db
          .select()
          .from(links)
          .where(eq(links.profileId, profile.id))
          .orderBy(asc(links.position));
        return { profile, links: profileLinks };
      } catch (retryErr) {
        console.warn("[queries] auto-heal retry failed:", (retryErr as Error).message);
      }
    }
    throw err;
  }
});

export const getBioByDomain = cache(async (domain: string): Promise<BioBundle | null> => {
  try {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.customDomain, domain.toLowerCase().trim()))
      .limit(1);
    if (!profile) return null;
    const profileLinks = await db
      .select()
      .from(links)
      .where(eq(links.profileId, profile.id))
      .orderBy(asc(links.position));
    return { profile, links: profileLinks };
  } catch (err: unknown) {
    const msg = (((err as Error)?.message || "") + " " + String(err)).toLowerCase();
    if (
      msg.includes("does not exist") ||
      msg.includes("column") ||
      msg.includes("relation") ||
      msg.includes("no such column") ||
      msg.includes("no such table") ||
      msg.includes("sqlite_error") ||
      msg.includes("undefined_column") ||
      msg.includes("undefined_table")
    ) {
      try {
        const { autoMigrate } = await import("@/db/auto-migrate");
        await autoMigrate(true);
        const [profile] = await db
          .select()
          .from(profiles)
          .where(eq(profiles.customDomain, domain.toLowerCase().trim()))
          .limit(1);
        if (!profile) return null;
        const profileLinks = await db
          .select()
          .from(links)
          .where(eq(links.profileId, profile.id))
          .orderBy(asc(links.position));
        return { profile, links: profileLinks };
      } catch (retryErr) {
        console.warn("[queries] auto-heal retry failed:", (retryErr as Error).message);
      }
    }
    throw err;
  }
});
