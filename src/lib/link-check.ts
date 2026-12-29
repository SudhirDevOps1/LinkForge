// =============================================================================
// 🩺 Link Health Checker — detects broken / redirected bio links
// -----------------------------------------------------------------------------
// Uses the SSRF-safe outbound fetch guard (https/http public targets only,
// DNS-pinned, private IP blocked, bounded redirects + timeout).
// Pure classification/batch helpers are unit-testable without network access.
// =============================================================================
import { safeFetch, UnsafeOutboundError } from "@/lib/outbound";

export type LinkHealthStatus = "ok" | "redirect" | "broken" | "blocked" | "timeout" | "error";

export interface LinkHealthResult {
  id?: string;
  url: string;
  status: LinkHealthStatus;
  httpStatus?: number;
  finalUrl?: string;
  error?: string;
}

/** Only web links can be probed; mailto:, tel:, upi: etc. are skipped. */
export function isCheckableLinkUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** Map an HTTP status code to a health bucket. */
export function classifyLinkHealthStatus(httpStatus: number): LinkHealthStatus {
  if (httpStatus >= 200 && httpStatus < 300) return "ok";
  if (httpStatus >= 300 && httpStatus < 400) return "redirect";
  return "broken";
}

const CHECK_HEADERS = {
  "User-Agent": "LinkForge-LinkChecker/1.0 (+https://github.com/SudhirDevOps1/LinkForge)",
};

async function probe(
  url: string,
  method: "HEAD" | "GET",
  timeoutMs: number,
): Promise<Response> {
  return safeFetch(url, {
    method,
    allowHttp: true, // public http:// links are valid bio targets; SSRF IP checks still apply
    followSafeRedirects: true,
    maxRedirects: 4,
    timeoutMs,
    headers: CHECK_HEADERS,
  });
}

/** Probe a single URL and classify the result. Never throws. */
export async function checkLinkUrl(
  url: string,
  opts?: { timeoutMs?: number },
): Promise<Omit<LinkHealthResult, "id">> {
  if (!isCheckableLinkUrl(url)) {
    return { url, status: "blocked", error: "Unsupported URL scheme" };
  }

  const timeoutMs = opts?.timeoutMs ?? 6_000;
  try {
    let res = await probe(url, "HEAD", timeoutMs);
    // Some servers reject HEAD (405/501) or block its UA (403) — retry once with GET.
    if (res.status === 405 || res.status === 501 || res.status === 403) {
      await res.body?.cancel().catch(() => undefined);
      res = await probe(url, "GET", timeoutMs);
    }
    const httpStatus = res.status;
    const finalUrl = res.url && res.url !== url ? res.url : undefined;
    await res.body?.cancel().catch(() => undefined);
    return {
      url,
      status: classifyLinkHealthStatus(httpStatus),
      httpStatus,
      ...(finalUrl ? { finalUrl } : {}),
    };
  } catch (err) {
    const e = err as Error;
    if (e?.name === "AbortError" || /abort|timeout/i.test(e?.message ?? "")) {
      return { url, status: "timeout", error: "Request timed out" };
    }
    if (err instanceof UnsafeOutboundError) {
      return { url, status: "blocked", error: "Blocked by outbound safety policy" };
    }
    return { url, status: "error", error: (e?.message || "Request failed").slice(0, 160) };
  }
}

/**
 * Probe many links with bounded concurrency, preserving input order.
 * `check` can be injected in tests to avoid real network calls.
 */
export async function checkLinkBatch<T extends { id: string; url: string }>(
  items: T[],
  opts?: {
    concurrency?: number;
    timeoutMs?: number;
    check?: (
      url: string,
      o?: { timeoutMs?: number },
    ) => Promise<Omit<LinkHealthResult, "id">>;
  },
): Promise<Array<LinkHealthResult & { id: string }>> {
  const concurrency = Math.max(1, Math.min(opts?.concurrency ?? 4, 10));
  const check = opts?.check ?? checkLinkUrl;
  const results: Array<LinkHealthResult & { id: string }> = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      const item = items[index]!;
      const result = await check(item.url, { timeoutMs: opts?.timeoutMs });
      results[index] = { ...result, id: item.id };
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}
