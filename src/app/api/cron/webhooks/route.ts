// ⏱️ GET/POST /api/cron/webhooks — Drain due webhook retries (CRON_SECRET guarded)
import { and, eq, lt, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { webhookDeliveries } from "@/db/schema";
import { replayWebhookDelivery } from "@/lib/webhooks";

async function runRetries(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") ?? "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await autoMigrate();
  const due = await db
    .select({ id: webhookDeliveries.id })
    .from(webhookDeliveries)
    .where(
      and(
        eq(webhookDeliveries.status, "failed"),
        lt(webhookDeliveries.attempts, 5),
        lte(webhookDeliveries.nextRetryAt, new Date()),
      ),
    )
    .limit(25);

  let succeeded = 0;
  for (const row of due) {
    const res = await replayWebhookDelivery(row.id);
    if (res.success) succeeded++;
  }

  return NextResponse.json({
    ok: true,
    processed: due.length,
    succeeded,
    failed: due.length - succeeded,
  });
}

export const GET = runRetries;
export const POST = runRetries;
