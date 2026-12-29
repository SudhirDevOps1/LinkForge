// 📦 GET /api/orders/download/[token] — Expiring digital fulfillment download
import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { links, orders } from "@/db/schema";
import { hashDownloadToken, isDownloadAllowed } from "@/lib/payments";
import { isSafeRedirectUrl } from "@/lib/smart-routing";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  await autoMigrate();
  const { token } = await ctx.params;
  if (!token || token.length < 16 || token.length > 128) {
    return NextResponse.json({ error: "Invalid download token" }, { status: 400 });
  }

  const tokenHash = hashDownloadToken(token);
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.downloadTokenHash, tokenHash))
    .limit(1);

  if (!order) {
    return NextResponse.json({ error: "Download link not found" }, { status: 404 });
  }

  const check = isDownloadAllowed(order);
  if (!check.allowed) {
    return NextResponse.json({ error: check.reason || "Download unavailable" }, { status: 403 });
  }

  if (!order.linkId) {
    return NextResponse.json({ error: "No digital file attached to this order" }, { status: 404 });
  }

  const [link] = await db
    .select({ url: links.url })
    .from(links)
    .where(eq(links.id, order.linkId))
    .limit(1);

  if (!link || !isSafeRedirectUrl(link.url)) {
    return NextResponse.json({ error: "Asset unavailable" }, { status: 404 });
  }

  await db
    .update(orders)
    .set({ downloadCount: sql`${orders.downloadCount} + 1` })
    .where(eq(orders.id, order.id));

  return NextResponse.redirect(link.url, {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });
}
