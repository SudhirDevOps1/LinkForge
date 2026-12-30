// =============================================================================
// 📝 B2 / Object Storage-Backed Daily Blog Service (Zero Database Bloat)
// -----------------------------------------------------------------------------
// Blog contents (.txt / .md / .html) are stored 100% in Object Storage via
// StorageAdapter (Backblaze B2 in cloud, Local in offline/dev).
// Database is never bloated with heavy article bodies.
// Manifest index is maintained at `blogs/${profileId}/manifest.json`.
// =============================================================================
import { cache } from "react";
import { getStorageAdapter } from "./storage";
import { stripHtmlTags } from "./html-text";
import { decryptFilePayload, isPayloadEncrypted } from "./file-cipher";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { eq, or } from "drizzle-orm";

export type BlogFormat = "markdown" | "html" | "txt";

export interface BlogPostHeader {
  slug: string;
  title: string;
  excerpt: string;
  date: string; // ISO date string
  readingTime: string;
  tags: string[];
  format: BlogFormat;
  coverImage?: string;
  fileKey: string;
  updatedAt: string;
}

export interface BlogPostDetail extends BlogPostHeader {
  content: string;
}

export interface BlogManifest {
  profileId: string;
  updatedAt: string;
  posts: BlogPostHeader[];
}

function calculateReadingTime(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

function sanitizeBlogSlug(title: string, userSlug?: string): string {
  const base = (userSlug || title)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `post-${Date.now()}`;
}

/**
 * Resolve profile ID and Slug from DB to support transparent dual lookup
 */
async function resolveProfileIdentifiers(identifier: string): Promise<{ id: string; slug: string } | null> {
  try {
    const clean = (identifier || "").toLowerCase().trim();
    const prof = await db.query.profiles.findFirst({
      where: or(eq(profiles.id, identifier), eq(profiles.slug, clean)),
      columns: { id: true, slug: true },
    });
    return prof ? { id: prof.id, slug: prof.slug } : null;
  } catch {
    return null;
  }
}

// Per-request memoization — page render me same profile ka manifest ek hi baar
// storage/DB se read ho.
export const getBlogManifest = cache(async (profileIdentifier: string): Promise<BlogManifest> => {
  const adapter = await getStorageAdapter();
  const cleanId = (profileIdentifier || "").trim();

  // Helper to read manifest from storage key
  async function readKey(key: string): Promise<BlogManifest | null> {
    try {
      const obj = await adapter.getObject(key);
      if (!obj || !obj.data) return null;
      let rawData = obj.data;
      if (isPayloadEncrypted(rawData)) {
        rawData = decryptFilePayload(rawData);
      }
      const parsed = JSON.parse(rawData.toString("utf8")) as BlogManifest;
      return parsed && Array.isArray(parsed.posts) ? parsed : null;
    } catch {
      return null;
    }
  }

  // 1. Resolve canonical user slug folder (e.g. 'sudhir-32a7')
  const pair = await resolveProfileIdentifiers(cleanId);
  const canonicalFolder = pair?.slug || cleanId;

  let manifest = await readKey(`blogs/${canonicalFolder}/manifest.json`);
  if (manifest && manifest.posts && manifest.posts.length > 0) {
    manifest.profileId = canonicalFolder;
    return manifest;
  }

  // 2. Fallback & auto-migration: check legacy UUID folder if exists
  if (pair && pair.id && pair.id !== canonicalFolder) {
    const legacyManifest = await readKey(`blogs/${pair.id}/manifest.json`);
    if (legacyManifest && legacyManifest.posts && legacyManifest.posts.length > 0) {
      try {
        legacyManifest.profileId = canonicalFolder;
        // Fix fileKeys to point to canonical slug folder and copy missing files
        for (const post of legacyManifest.posts) {
          if (post.fileKey && post.fileKey.startsWith(`blogs/${pair.id}/`)) {
            const fileName = post.fileKey.replace(`blogs/${pair.id}/`, "");
            const oldObj = await adapter.getObject(post.fileKey);
            if (oldObj) {
              const contentType = post.format === "html" ? "text/html; charset=utf-8" : "text/markdown; charset=utf-8";
              await adapter.putObject(`blogs/${canonicalFolder}/${fileName}`, oldObj.data, contentType);
              await adapter.deleteObject(post.fileKey);
            }
            post.fileKey = `blogs/${canonicalFolder}/${fileName}`;
          }
        }
        const manifestBuffer = Buffer.from(JSON.stringify(legacyManifest, null, 2), "utf8");
        await adapter.putObject(`blogs/${canonicalFolder}/manifest.json`, manifestBuffer, "application/json; charset=utf-8");
        await adapter.deleteObject(`blogs/${pair.id}/manifest.json`);
      } catch (migrationErr) {
        console.warn("[blog] Migration from UUID to slug folder notice:", migrationErr);
      }
      return legacyManifest;
    }
  }

  return manifest || { profileId: canonicalFolder, updatedAt: new Date().toISOString(), posts: [] };
});

export async function saveBlogPost(
  profileId: string,
  input: {
    title: string;
    content: string;
    slug?: string;
    excerpt?: string;
    tags?: string[];
    format?: BlogFormat;
    coverImage?: string;
  },
  knownSlug?: string,
): Promise<BlogPostHeader> {
  const adapter = await getStorageAdapter();
  const slug = sanitizeBlogSlug(input.title, input.slug);
  const format: BlogFormat = input.format || "markdown";
  const ext = format === "html" ? "html" : format === "txt" ? "txt" : "md";

  // 1. Resolve canonical user slug folder (e.g. 'sudhir-32a7')
  let canonicalFolder = knownSlug?.trim();
  if (!canonicalFolder) {
    const pair = await resolveProfileIdentifiers(profileId);
    canonicalFolder = pair?.slug;
  }
  if (!canonicalFolder) {
    canonicalFolder = profileId;
  }

  const fileKey = `blogs/${canonicalFolder}/${slug}.${ext}`;
  const contentType = format === "html" ? "text/html; charset=utf-8" : "text/markdown; charset=utf-8";

  // 2. Upload blog content directly to single canonical folder
  await adapter.putObject(fileKey, Buffer.from(input.content, "utf8"), contentType);

  // 3. Generate excerpt and reading time
  const plainText = stripHtmlTags(input.content).replace(/[#*`_~\[\]]/g, "");
  const excerpt =
    input.excerpt?.trim() ||
    (plainText.length > 200 ? `${plainText.slice(0, 197)}...` : plainText) ||
    "No excerpt provided.";
  const readingTime = calculateReadingTime(plainText);
  const now = new Date().toISOString();

  const header: BlogPostHeader = {
    slug,
    title: input.title.trim(),
    excerpt,
    date: now,
    readingTime,
    tags: (input.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean),
    format,
    coverImage: input.coverImage?.trim() || undefined,
    fileKey,
    updatedAt: now,
  };

  // 4. Update manifest in the single canonical folder
  const manifest = await getBlogManifest(canonicalFolder);
  const existingIdx = manifest.posts.findIndex((p) => p.slug === slug);
  if (existingIdx >= 0) {
    header.date = manifest.posts[existingIdx].date; // preserve original publish date
    manifest.posts[existingIdx] = header;
  } else {
    manifest.posts.unshift(header);
  }
  manifest.updatedAt = now;
  manifest.profileId = canonicalFolder;

  const manifestBuffer = Buffer.from(JSON.stringify(manifest, null, 2), "utf8");

  await adapter.putObject(
    `blogs/${canonicalFolder}/manifest.json`,
    manifestBuffer,
    "application/json; charset=utf-8",
  );

  // 5. Clean up old legacy UUID folder files if any (prevents double folders in B2)
  if (canonicalFolder !== profileId) {
    try {
      await adapter.deleteObject(`blogs/${profileId}/manifest.json`);
      await adapter.deleteObject(`blogs/${profileId}/${slug}.${ext}`);
    } catch {
      // Ignore legacy cleanup errors
    }
  }

  return header;
}

export async function getBlogPost(profileIdentifier: string, slug: string): Promise<BlogPostDetail | null> {
  const manifest = await getBlogManifest(profileIdentifier);
  const header = manifest.posts.find((p) => p.slug === slug);
  if (!header) return null;

  const adapter = await getStorageAdapter();
  try {
    const obj = await adapter.getObject(header.fileKey);
    if (obj && obj.data) {
      let rawData = obj.data;
      if (isPayloadEncrypted(rawData)) {
        rawData = decryptFilePayload(rawData);
      }
      return { ...header, content: rawData.toString("utf8") };
    }
  } catch (err) {
    console.error(`[blog] Failed to fetch primary content for ${header.fileKey}:`, err);
  }

  // Fallback check if fileKey was keyed by alternative identifier
  const pair = await resolveProfileIdentifiers(profileIdentifier);
  if (pair) {
    const altTarget = pair.id === profileIdentifier ? pair.slug : pair.id;
    const ext = header.format === "html" ? "html" : header.format === "txt" ? "txt" : "md";
    const altKey = `blogs/${altTarget}/${slug}.${ext}`;
    try {
      const obj = await adapter.getObject(altKey);
      if (obj && obj.data) {
        let rawData = obj.data;
        if (isPayloadEncrypted(rawData)) {
          rawData = decryptFilePayload(rawData);
        }
        return { ...header, fileKey: altKey, content: rawData.toString("utf8") };
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export async function deleteBlogPost(profileIdentifier: string, slug: string): Promise<boolean> {
  const manifest = await getBlogManifest(profileIdentifier);
  const header = manifest.posts.find((p) => p.slug === slug);
  if (!header) return false;

  const adapter = await getStorageAdapter();
  try {
    await adapter.deleteObject(header.fileKey);
  } catch (err) {
    console.warn(`[blog] Failed to delete file ${header.fileKey}:`, err);
  }

  // Determine canonical folder
  const pair = await resolveProfileIdentifiers(profileIdentifier);
  const canonicalFolder = pair?.slug || manifest.profileId;

  // Also clean up from legacy UUID path if exists
  if (pair && pair.id && pair.id !== canonicalFolder) {
    const ext = header.format === "html" ? "html" : header.format === "txt" ? "txt" : "md";
    try {
      await adapter.deleteObject(`blogs/${pair.id}/${slug}.${ext}`);
    } catch {
      // ignore
    }
  }

  manifest.posts = manifest.posts.filter((p) => p.slug !== slug);
  manifest.updatedAt = new Date().toISOString();

  const manifestBuffer = Buffer.from(JSON.stringify(manifest, null, 2), "utf8");

  await adapter.putObject(
    `blogs/${canonicalFolder}/manifest.json`,
    manifestBuffer,
    "application/json; charset=utf-8",
  );

  return true;
}
