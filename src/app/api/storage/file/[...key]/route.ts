// =============================================================================
// 🔒 /api/storage/file/[...key] — Authenticated Server Proxy / Streaming Route
// Streams private B2 objects safely without exposing storage credentials.
// Supports local PUT direct upload during local testing/development.
// =============================================================================
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "@/config/storage.config";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { decryptFilePayload, encryptFilePayload, isPayloadEncrypted } from "@/lib/file-cipher";
import { getStorageAdapter, sanitizeKey } from "@/lib/storage";

type RouteCtx = { params: Promise<{ key: string[] }> };

// Fast in-memory cache for hot files (images, avatars, thumbnails) to prevent repeated B2 downloads
interface CachedFile {
  data: Buffer;
  contentType: string;
  contentEncoding?: string;
  expiresAt: number;
}
const MEMORY_CACHE = new Map<string, CachedFile>();
const MAX_CACHEABLE_FILE_SIZE = 15 * 1024 * 1024; // 15MB per file
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 Hour
// Bounded LRU cache — pehle Map unbounded tha, unique files se server memory
// OOM tak ja sakti thi. Ab entries + total bytes dono capped hain.
const MAX_CACHE_ENTRIES = 150;
const MAX_CACHE_TOTAL_BYTES = 64 * 1024 * 1024; // 64MB total
let cacheBytes = 0;

function cacheGet(key: string): CachedFile | undefined {
  const entry = MEMORY_CACHE.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    MEMORY_CACHE.delete(key);
    cacheBytes -= entry.data.length;
    return undefined;
  }
  // Recency refresh (Map insertion order = LRU order)
  MEMORY_CACHE.delete(key);
  MEMORY_CACHE.set(key, entry);
  return entry;
}

function cacheSet(key: string, entry: CachedFile): void {
  const existing = MEMORY_CACHE.get(key);
  if (existing) {
    MEMORY_CACHE.delete(key);
    cacheBytes -= existing.data.length;
  }
  MEMORY_CACHE.set(key, entry);
  cacheBytes += entry.data.length;
  while ((cacheBytes > MAX_CACHE_TOTAL_BYTES || MEMORY_CACHE.size > MAX_CACHE_ENTRIES) && MEMORY_CACHE.size > 0) {
    const oldestKey = MEMORY_CACHE.keys().next().value as string | undefined;
    if (!oldestKey) break;
    const oldest = MEMORY_CACHE.get(oldestKey);
    MEMORY_CACHE.delete(oldestKey);
    if (oldest) cacheBytes -= oldest.data.length;
  }
}

// Public proxy sirf published assets serve kare — `blogs/` (manifests, drafts)
// aur kisi bhi internal prefix ko public GET se bahar rakho.
const ALLOWED_PUBLIC_PREFIXES = ["files/", "avatars/", "thumbs/", "uploads/"];

export const GET = handle(async (req: Request, ctx: RouteCtx) => {
  await guardRateLimit(req, "storage:download", 120);

  const { key } = await ctx.params;
  const rawKey = (key ?? []).join("/");
  let safeKey: string;
  try {
    safeKey = sanitizeKey(rawKey);
  } catch {
    throw new ApiError(400, "Invalid storage key");
  }
  if (!ALLOWED_PUBLIC_PREFIXES.some((p) => safeKey.startsWith(p))) {
    throw new ApiError(403, "Forbidden storage key");
  }

  const ifNoneMatch = req.headers.get("if-none-match");
  const etag = `"${Buffer.from(safeKey).toString("base64").slice(0, 27)}"`;

  // 🚀 1. Browser 304 Not Modified: ZERO bytes sent from server or B2!
  if (ifNoneMatch && ifNoneMatch === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        "ETag": etag,
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
      },
    });
  }

  // 🚀 2. Server In-Memory Cache: ZERO B2 download calls & pre-decrypted!
  let file: { data: Buffer; contentType: string; contentEncoding?: string } | null = null;
  const cached = cacheGet(safeKey);
  if (cached) {
    file = cached;
  } else {
    const adapter = await getStorageAdapter();
    const fetched = await adapter.getObject(safeKey);
    if (fetched) {
      // 🔐 Zero-Knowledge Decryption: Decrypt B2 ciphertext if encrypted
      let data = fetched.data;
      if (isPayloadEncrypted(data)) {
        data = decryptFilePayload(data);
      }

      // Check for GZIP magic bytes (0x1f, 0x8b)
      const isGzipPayload = data.length >= 2 && data[0] === 0x1f && data[1] === 0x8b;
      const contentEncoding =
        fetched.contentEncoding ||
        (safeKey.endsWith(".gz") || isGzipPayload ? "gzip" : undefined);

      file = {
        data,
        contentType: fetched.contentType,
        contentEncoding,
      };
      if (file.data.length <= MAX_CACHEABLE_FILE_SIZE) {
        cacheSet(safeKey, {
          ...file,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
      }
    }
  }

  if (!file) {
    return json({ error: "File not found" }, { status: 404 });
  }

  const urlObj = new URL(req.url);
  const isDownload = urlObj.searchParams.get("download") === "1";
  const customName = urlObj.searchParams.get("name");

  const filename = safeKey.split("/").pop() ?? "file";
  const rawName = customName || filename;
  const cleanFilename = rawName.replace(/["\r\n]/g, "").replace(/\.gz$/i, "");
  const disposition = isDownload
    ? `attachment; filename="${cleanFilename}"`
    : `inline; filename="${cleanFilename}"`;

  let responseData = file.data;
  let responseEncoding = file.contentEncoding;

  // For explicit downloads, decompress GZIP so the saved file opens immediately in all viewers
  if (isDownload && file.contentEncoding === "gzip") {
    try {
      const { gunzipSync } = await import("node:zlib");
      responseData = gunzipSync(file.data);
      responseEncoding = undefined;
    } catch {
      // fallback to original
    }
  }

  // 🚀 3. Vercel Edge CDN Caching (s-maxage=31536000):
  const headers: Record<string, string> = {
    "Content-Type": file.contentType || "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
    "ETag": etag,
    "Content-Disposition": disposition,
    "Content-Length": String(responseData.length),
    "X-Content-Type-Options": "nosniff",
  };
  if (responseEncoding) {
    headers["Content-Encoding"] = responseEncoding;
  }

  return new Response(new Uint8Array(responseData), {
    status: 200,
    headers,
  });
});

export const PUT = handle(async (req: Request, ctx: RouteCtx) => {
  // 🔒 Pehle ye route bilkul unauthenticated tha — koi bhi kisi bhi key
  // (avatars/, blogs/, doosre users ke uploads/) ko overwrite kar sakta tha.
  assertSameOrigin(req);
  await guardRateLimit(req, "storage:upload", 30);
  const { user } = await requireUser();
  if (!user) throw new ApiError(401, "Unauthorized");

  const { key } = await ctx.params;
  const rawKey = (key ?? []).join("/");
  let safeKey: string;
  try {
    safeKey = sanitizeKey(rawKey);
  } catch {
    throw new ApiError(400, "Invalid storage key");
  }

  // Sirf apne hi uploads prefix me likh sakta hai (presign-upload isi format
  // me key deta hai: uploads/<userId>/<uuid>-<filename>)
  if (!safeKey.startsWith(`uploads/${user.id}/`)) {
    throw new ApiError(403, "Forbidden storage key");
  }

  const contentType = (req.headers.get("content-type") || "application/octet-stream")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!(ALLOWED_UPLOAD_TYPES as readonly string[]).includes(contentType)) {
    throw new ApiError(400, "File type not allowed");
  }

  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, `File size exceeds limit (${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB max)`);
  }

  const contentEncoding = req.headers.get("content-encoding") ?? undefined;
  const arrayBuf = await req.arrayBuffer();
  if (arrayBuf.byteLength > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, `File size exceeds limit (${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB max)`);
  }
  const rawBuf = Buffer.from(arrayBuf);
  const buf: Buffer = isPayloadEncrypted(rawBuf) ? rawBuf : encryptFilePayload(rawBuf);

  const adapter = await getStorageAdapter();
  await adapter.putObject(safeKey, buf, contentType, { contentEncoding });

  return json({ success: true, key: safeKey });
});
