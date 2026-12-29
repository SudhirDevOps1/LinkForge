// 🔕 /api/subscribe/unsubscribe — 1-click GDPR & RFC 8058 unsubscribe
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { subscribers } from "@/db/schema";

async function processUnsubscribe(token: string | null) {
  await autoMigrate();
  if (!token || token.length < 16 || token.length > 128) {
    return { ok: false, message: "Invalid unsubscribe link." };
  }
  const [updated] = await db
    .update(subscribers)
    .set({ status: "unsubscribed" })
    .where(eq(subscribers.unsubscribeToken, token))
    .returning({ id: subscribers.id });

  if (!updated) {
    return { ok: false, message: "Subscription not found or already removed." };
  }
  return { ok: true, message: "You have been successfully unsubscribed." };
}

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  const res = await processUnsubscribe(token);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Unsubscribe — LinkForge</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#09090b;color:#f4f4f5;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
.card{max-width:420px;background:#18181b;border:1px solid #27272a;border-radius:16px;padding:32px;text-align:center}
h1{font-size:20px;margin:0 0 8px}p{color:#a1a1aa;font-size:14px;line-height:1.5;margin:0}</style></head>
<body><div class="card"><h1>${res.ok ? "Unsubscribed" : "Unable to unsubscribe"}</h1><p>${res.message}</p></div></body></html>`;
  return new NextResponse(html, {
    status: res.ok ? 200 : 400,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  const res = await processUnsubscribe(token);
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
