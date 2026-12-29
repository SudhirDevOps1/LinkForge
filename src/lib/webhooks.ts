// =============================================================================
// 🪝 Webhooks — click/view events par outbound signed HTTP callbacks
// Har request `X-LinkForge-Signature: <hmac-sha256-hex>` header ke saath jati
// hai — receiver apne secret se verify kar sakta hai.
// =============================================================================
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { webhookDeliveries, webhooks } from "@/db/schema";
import { hmacSha256Hex } from "@/lib/crypto";
import { safeFetch } from "@/lib/outbound";

export type WebhookEventType = "click" | "view" | "test" | "inquiry" | "subscribe" | "order.paid";

export interface WebhookPayload {
  event: WebhookEventType;
  timestamp: string;
  data: Record<string, unknown>;
}

/**
 * Format payload according to target platform (Discord, Slack, Google Apps Script, Stoat/Custom)
 */
/**
 * Auto-normalizes URLs for known platforms (e.g. Stoat / Revolt web frontend -> backend API)
 */
export function normalizeWebhookUrl(rawUrl: string): string {
  let url = rawUrl.trim();
  // Stoat / Revolt: Web frontend is hosted at stoat.chat/webhooks/..., but backend API is at api.stoat.chat/webhooks/...
  if (url.startsWith("https://stoat.chat/webhooks/") || url.startsWith("http://stoat.chat/webhooks/")) {
    url = url.replace(/https?:\/\/stoat\.chat\/webhooks\//, "https://api.stoat.chat/webhooks/");
  } else if (url.startsWith("https://revolt.chat/webhooks/") || url.startsWith("http://revolt.chat/webhooks/")) {
    url = url.replace(/https?:\/\/revolt\.chat\/webhooks\//, "https://api.revolt.chat/webhooks/");
  }
  return url;
}

/**
 * Platform ke mutabiq payload format karo:
 * - Discord: Rich embed JSON
 * - Slack: Block text JSON
 * - Google Apps Script: Flat JSON (taaki Google Sheets direct appendRow kar sake)
 * - Stoat / Revolt: Channel markdown message content
 * - Generic: Full JSON payload + HMAC header
 */
function formatPayloadForUrl(
  rawUrl: string,
  payload: WebhookPayload
): { targetUrl: string; body: string; headers: Record<string, string>; followSafeRedirects?: boolean } {
  const targetUrl = normalizeWebhookUrl(rawUrl);
  // Platform detection sirf parsed URL ke host/path se — `includes()` query
  // string ya path me craft karke galat payload format inject kiya ja sakta tha.
  let parsedTarget: URL | null = null;
  try {
    parsedTarget = new URL(targetUrl);
  } catch {
    parsedTarget = null;
  }
  const host = parsedTarget?.hostname.toLowerCase() ?? "";
  const pathname = parsedTarget?.pathname ?? "";
  const isDiscord =
    (host === "discord.com" ||
      host === "discordapp.com" ||
      host === "ptb.discord.com" ||
      host === "canary.discord.com") &&
    pathname.startsWith("/api/webhooks");
  const isSlack = host === "hooks.slack.com";
  const isGoogleAppsScript = host === "script.google.com";
  const isStoat =
    host === "stoat.chat" ||
    host === "api.stoat.chat" ||
    host === "revolt.chat" ||
    host === "api.revolt.chat";

  const timeStr = new Date(payload.timestamp).toUTCString();

  if (isDiscord) {
    let title = `🔔 Event: ${payload.event.toUpperCase()}`;
    let desc = "LinkForge Webhook Event";
    let color = 9133302; // #8b5cf6 Violet

    if (payload.event === "click") {
      title = "🔗 Link Clicked!";
      desc = `Visitor clicked **${payload.data.title || "link"}**`;
      color = 9133302; // Violet
    } else if (payload.event === "subscribe") {
      title = "🎉 New Newsletter Subscriber!";
      desc = `**${payload.data.subscriberEmail}** joined your audience!`;
      color = 5763719; // Emerald
    } else if (payload.event === "inquiry") {
      title = "💼 New Brand Deal Inquiry!";
      desc = `New proposal received from **${payload.data.brandName || payload.data.name || "Sponsor"}**`;
      color = 15105570; // Amber
    } else if (payload.event === "test") {
      title = "⚡ Webhook Verified & Active!";
      desc = "LinkForge webhook test dispatched successfully. Real-time events are ready!";
      color = 1752220; // Cyan
    }

    const fields = Object.entries(payload.data)
      .filter(([k]) => k !== "linkId" && k !== "webhookId")
      .map(([key, val]) => ({
        name: key.replace(/([A-Z])/g, " $1").toUpperCase(),
        value: String(val || "N/A"),
        inline: true,
      }));

    const discordBody = JSON.stringify({
      username: "LinkForge Alerts",
      avatar_url: "https://linkforge.dev/icon.svg",
      embeds: [
        {
          title,
          description: desc,
          color,
          timestamp: payload.timestamp,
          fields,
          footer: { text: "LinkForge Webhooks" },
        },
      ],
    });
    return {
      targetUrl,
      body: discordBody,
      headers: { "Content-Type": "application/json" },
    };
  }

  if (isSlack) {
    let text = `🔔 *LinkForge Event: ${payload.event.toUpperCase()}*`;
    if (payload.event === "click") {
      text = `🔗 *Link Clicked:* <${payload.data.url}|${payload.data.title || "Link"}> on @${payload.data.profileSlug || "profile"}\n• Source: ${payload.data.referrer || "Direct"} • Device: ${payload.data.device || "Desktop"}`;
    } else if (payload.event === "subscribe") {
      text = `🎉 *New Subscriber:* ${payload.data.subscriberEmail} joined @${payload.data.profileSlug || "profile"} newsletter!`;
    } else if (payload.event === "inquiry") {
      text = `💼 *Brand Deal Proposal:* ${payload.data.brandName || payload.data.name} (${payload.data.contactEmail || payload.data.email || "N/A"}) — Budget: ${payload.data.budget || "Negotiable"}`;
    } else if (payload.event === "test") {
      text = `⚡ *LinkForge Webhook Verified & Active!* (Live events connected)`;
    }

    const slackBody = JSON.stringify({ text });
    return {
      targetUrl,
      body: slackBody,
      headers: { "Content-Type": "application/json" },
    };
  }

  if (isGoogleAppsScript) {
    // Google Apps Script expects flat JSON for easy Sheets logging + follows 302 redirect
    const gasBody = JSON.stringify({
      event: payload.event,
      timestamp: payload.timestamp,
      profileUsername: payload.data.profileSlug || "",
      ...payload.data,
    });
    return {
      targetUrl,
      body: gasBody,
      headers: { "Content-Type": "application/json" },
      followSafeRedirects: true,
    };
  }

  if (isStoat) {
    // Stoat / Revolt expects a channel message payload with formatted markdown "content"
    let message = "";
    if (payload.event === "click") {
      message = [
        `🔗 **Link Clicked!**`,
        `• **Title**: ${payload.data.title || "Custom Link"}`,
        `• **Target**: ${payload.data.url || "N/A"}`,
        payload.data.profileSlug ? `• **Profile**: @${payload.data.profileSlug}` : null,
        payload.data.referrer ? `• **Source**: ${payload.data.referrer}` : null,
        payload.data.device ? `• **Device**: ${payload.data.device}` : null,
        `🕒 *${timeStr}*`,
      ].filter(Boolean).join("\n");
    } else if (payload.event === "subscribe") {
      message = [
        `🎉 **New Newsletter Subscriber!**`,
        `• **Subscriber**: ${payload.data.subscriberEmail || "N/A"}`,
        payload.data.profileSlug ? `• **Profile**: @${payload.data.profileSlug}` : null,
        `• **Status**: Active Member`,
        `🕒 *${timeStr}*`,
      ].filter(Boolean).join("\n");
    } else if (payload.event === "inquiry") {
      message = [
        `💼 **New Brand Sponsorship Inquiry!**`,
        `• **Brand**: ${payload.data.brandName || payload.data.name || "Partner"}`,
        `• **Contact**: ${payload.data.contactEmail || payload.data.email || "N/A"}`,
        `• **Budget**: ${payload.data.budget || "Negotiable"}`,
        payload.data.message ? `• **Message**: ${payload.data.message}` : null,
        `🕒 *${timeStr}*`,
      ].filter(Boolean).join("\n");
    } else if (payload.event === "test") {
      message = [
        `⚡ **LinkForge Webhook Verified & Active!**`,
        `• **Status**: Operational (HTTP 200)`,
        `• **Integration**: Live notifications connected`,
        `🕒 *${timeStr}*`,
      ].join("\n");
    } else {
      message = [
        `🔔 **LinkForge Event: ${payload.event.toUpperCase()}**`,
        ...Object.entries(payload.data)
          .filter(([k]) => k !== "linkId" && k !== "webhookId")
          .map(([k, v]) => `• **${k}**: ${v}`),
        `🕒 *${timeStr}*`,
      ].join("\n");
    }

    const stoatBody = JSON.stringify({
      content: message,
    });
    return {
      targetUrl,
      body: stoatBody,
      headers: { "Content-Type": "application/json" },
    };
  }

  // Default LinkForge signed payload (Custom endpoints)
  const defaultBody = JSON.stringify(payload);
  return {
    targetUrl,
    body: defaultBody,
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "LinkForge-Webhooks/1.0",
      "X-LinkForge-Event": payload.event,
    },
  };
}

/**
 * Single delivery attempt — SSRF-safe (https-only, DNS-pinned, platform-aware).
 * Returns detailed telemetry for audit logging and exponential backoff retries.
 */
interface AttemptResult {
  ok: boolean;
  statusCode: number | null;
  responseSnippet: string;
  latencyMs: number;
}

async function attemptDetailed(
  url: string,
  secret: string,
  payload: WebhookPayload,
): Promise<AttemptResult> {
  const { targetUrl, body, headers, followSafeRedirects } = formatPayloadForUrl(url, payload);
  const finalHeaders: Record<string, string> = {
    ...headers,
    "X-LinkForge-Signature": hmacSha256Hex(secret, body),
  };

  const startedAt = Date.now();
  try {
    const res = await safeFetch(targetUrl, {
      method: "POST",
      headers: finalHeaders,
      body,
      timeoutMs: 6_000,
      followSafeRedirects,
    });
    const text = await res.text().catch(() => "");
    return {
      ok: res.ok,
      statusCode: res.status,
      responseSnippet: text.slice(0, 500),
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    const message = (err as Error).message || "Connection failed";
    console.warn(`[webhooks] attempt failed → ${targetUrl}:`, message);
    return {
      ok: false,
      statusCode: null,
      responseSnippet: message.slice(0, 500),
      latencyMs: Date.now() - startedAt,
    };
  }
}

const BACKOFF_MINUTES = [1, 5, 30, 120]; // exponential retry schedule (max 5 attempts)

function computeNextRetry(attempts: number): Date | null {
  if (attempts >= BACKOFF_MINUTES.length + 1) return null;
  const mins = BACKOFF_MINUTES[attempts - 1] ?? 120;
  return new Date(Date.now() + mins * 60_000);
}

/** Profile ke saare active webhooks ko event bhejo + delivery audit log save karo. */
export async function triggerWebhooks(
  profileId: string,
  event: WebhookEventType,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    await autoMigrate();
    const hooks = await db
      .select()
      .from(webhooks)
      .where(eq(webhooks.profileId, profileId));
    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      data,
    };
    const targets = hooks.filter(
      (h) => h.isActive && h.events.split(",").map((e) => e.trim()).includes(event),
    );
    await Promise.allSettled(
      targets.map(async (h) => {
        const res = await attemptDetailed(h.url, h.secret, payload);
        try {
          await db.insert(webhookDeliveries).values({
            id: crypto.randomUUID(),
            webhookId: h.id,
            profileId,
            event,
            payload,
            status: res.ok ? "success" : "failed",
            statusCode: res.statusCode,
            responseSnippet: res.responseSnippet,
            latencyMs: res.latencyMs,
            attempts: 1,
            nextRetryAt: res.ok ? null : computeNextRetry(1),
            lastAttemptAt: new Date(),
          });
        } catch (logErr) {
          console.warn("[webhooks] delivery log insert skipped:", (logErr as Error).message);
        }
      }),
    );
  } catch (err) {
    console.warn("[webhooks] trigger error:", (err as Error).message);
  }
}

/** Replays a stored webhook delivery (manual button or cron retry worker). */
export async function replayWebhookDelivery(
  deliveryId: string,
  profileId?: string,
): Promise<{ found: boolean; success: boolean; statusCode: number | null; latencyMs: number; responseSnippet?: string }> {
  await autoMigrate();
  const whereClause = profileId
    ? and(eq(webhookDeliveries.id, deliveryId), eq(webhookDeliveries.profileId, profileId))
    : eq(webhookDeliveries.id, deliveryId);
  const [delivery] = await db.select().from(webhookDeliveries).where(whereClause).limit(1);
  if (!delivery) {
    return { found: false, success: false, statusCode: null, latencyMs: 0 };
  }
  const [hook] = await db.select().from(webhooks).where(eq(webhooks.id, delivery.webhookId)).limit(1);
  if (!hook) {
    return { found: false, success: false, statusCode: null, latencyMs: 0 };
  }

  const res = await attemptDetailed(hook.url, hook.secret, delivery.payload as WebhookPayload);
  const nextAttempts = (delivery.attempts ?? 1) + 1;
  await db
    .update(webhookDeliveries)
    .set({
      status: res.ok ? "success" : "failed",
      statusCode: res.statusCode,
      responseSnippet: res.responseSnippet,
      latencyMs: res.latencyMs,
      attempts: nextAttempts,
      nextRetryAt: res.ok ? null : computeNextRetry(nextAttempts),
      lastAttemptAt: new Date(),
    })
    .where(eq(webhookDeliveries.id, delivery.id));

  return {
    found: true,
    success: res.ok,
    statusCode: res.statusCode,
    latencyMs: res.latencyMs,
    responseSnippet: res.responseSnippet,
  };
}

export interface WebhookTestResult {
  found: boolean;
  success: boolean;
  statusCode?: number;
  statusText?: string;
  latencyMs: number;
  error?: string;
}

/** Settings UI ka "Send test" button isko call karta hai aur live HTTP response return karta hai */
export async function sendTestWebhook(webhookId: string, profileId: string): Promise<WebhookTestResult> {
  const rows = await db
    .select()
    .from(webhooks)
    .where(eq(webhooks.id, webhookId));
  const hook = rows.find((h) => h.profileId === profileId);
  if (!hook) {
    return { found: false, success: false, latencyMs: 0, error: "Webhook not found" };
  }

  const start = Date.now();
  const payload: WebhookPayload = {
    event: "test",
    timestamp: new Date().toISOString(),
    data: { message: "LinkForge webhook test event", webhookId },
  };

  const { targetUrl, body, headers, followSafeRedirects } = formatPayloadForUrl(hook.url, payload);
  const finalHeaders: Record<string, string> = {
    ...headers,
    "X-LinkForge-Signature": hmacSha256Hex(hook.secret, body),
  };

  try {
    const res = await safeFetch(targetUrl, {
      method: "POST",
      headers: finalHeaders,
      body,
      timeoutMs: 6_000,
      followSafeRedirects,
    });
    await res.arrayBuffer().catch(() => undefined);
    const latencyMs = Date.now() - start;
    return {
      found: true,
      success: res.ok,
      statusCode: res.status,
      statusText: res.statusText,
      latencyMs,
      error: res.ok ? undefined : `Receiver returned HTTP ${res.status} ${res.statusText || ""}`.trim(),
    };
  } catch (err: unknown) {
    const latencyMs = Date.now() - start;
    return {
      found: true,
      success: false,
      latencyMs,
      error: (err as Error).message || "Connection failed",
    };
  }
}
