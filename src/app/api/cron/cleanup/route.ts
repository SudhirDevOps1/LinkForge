// 🧹 GET/POST /api/cron/cleanup — DB & B2 Anti-Bloat Retention Cleaner
// -----------------------------------------------------------------------------
// Prevents Postgres/Neon/Turso/D1 and storage tickets from filling up:
//   - Old raw `events` older than ANALYTICS_RETENTION_DAYS (default 30)
//   - Old `webhook_deliveries` older than WEBHOOK_LOG_RETENTION_DAYS (default 14)
//   - Expired `upload_tickets`, `sessions`, `password_reset_tokens`
//   - Sent `mail_outbox` entries older than 7 days
// Guarded by Bearer CRON_SECRET.
import { isNotNull, lt, and } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import {
  events,
  mailOutbox,
  passwordResetTokens,
  scrapeCache,
  sessions,
  uploadTickets,
  webhookDeliveries,
} from "@/db/schema";

async function runCleanup(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") ?? "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await autoMigrate();
  const now = Date.now();
  const eventDays = Math.max(7, Number(process.env.ANALYTICS_RETENTION_DAYS ?? 30));
  const webhookDays = Math.max(3, Number(process.env.WEBHOOK_LOG_RETENTION_DAYS ?? 14));

  const eventCutoff = new Date(now - eventDays * 86_400_000);
  const webhookCutoff = new Date(now - webhookDays * 86_400_000);
  const mailCutoff = new Date(now - 7 * 86_400_000);
  const nowDate = new Date(now);

  const results: Record<string, string> = {};

  for (const [label, fn] of [
    ["events", () => db.delete(events).where(lt(events.createdAt, eventCutoff))],
    ["webhookDeliveries", () => db.delete(webhookDeliveries).where(lt(webhookDeliveries.createdAt, webhookCutoff))],
    ["uploadTickets", () => db.delete(uploadTickets).where(lt(uploadTickets.expiresAt, nowDate))],
    ["sessions", () => db.delete(sessions).where(lt(sessions.expiresAt, nowDate))],
    ["passwordResetTokens", () => db.delete(passwordResetTokens).where(lt(passwordResetTokens.expiresAt, nowDate))],
    ["scrapeCache", () => db.delete(scrapeCache).where(lt(scrapeCache.expiresAt, nowDate))],
    [
      "mailOutbox",
      () => db.delete(mailOutbox).where(and(isNotNull(mailOutbox.sentAt), lt(mailOutbox.createdAt, mailCutoff))),
    ],
  ] as const) {
    try {
      await fn();
      results[label] = "pruned";
    } catch (err) {
      results[label] = `skipped: ${(err as Error).message}`;
    }
  }

  return NextResponse.json({
    ok: true,
    retention: { eventDays, webhookDays, mailDays: 7 },
    results,
  });
}

export const GET = runCleanup;
export const POST = runCleanup;
