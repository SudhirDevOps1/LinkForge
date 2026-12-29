// 💳 POST /api/webhooks/razorpay — Idempotent Razorpay payment fulfillment
import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { coupons, mailOutbox, orders } from "@/db/schema";
import { decryptEmail } from "@/lib/db-cipher";
import { generateDownloadToken, verifyRazorpaySignature } from "@/lib/payments";
import { triggerWebhooks } from "@/lib/webhooks";

export async function POST(req: Request) {
  await autoMigrate();
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (!verifyRazorpaySignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid Razorpay signature" }, { status: 401 });
  }

  let body: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          notes?: { orderId?: string };
        };
      };
    };
  };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (body.event !== "payment.captured" && body.event !== "order.paid") {
    return NextResponse.json({ ok: true, ignored: body.event ?? "unknown" });
  }

  const entity = body.payload?.payment?.entity;
  const lookupOrderId = entity?.notes?.orderId || entity?.order_id;
  if (!lookupOrderId) {
    return NextResponse.json({ error: "Missing order reference" }, { status: 400 });
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.providerOrderId, lookupOrderId))
    .limit(1);

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.status === "paid") {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const { rawToken, tokenHash, expiresAt } = generateDownloadToken();
  await db
    .update(orders)
    .set({
      status: "paid",
      providerPaymentId: entity?.id ?? null,
      downloadTokenHash: tokenHash,
      downloadExpiresAt: expiresAt,
      paidAt: new Date(),
    })
    .where(eq(orders.id, order.id));

  if (order.couponCode) {
    await db
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(and(eq(coupons.profileId, order.profileId), eq(coupons.code, order.couponCode)));
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  const downloadUrl = `${appUrl}/api/orders/download/${rawToken}`;
  await db.insert(mailOutbox).values({
    toEmail: decryptEmail(order.buyerEmail),
    subject: "Your LinkForge order is confirmed! 🎉",
    body: [
      "Thank you for your purchase!",
      "",
      `Order ID: ${order.id}`,
      `Download Link (expires ${expiresAt.toUTCString()}):`,
      downloadUrl,
    ].join("\n"),
  });

  await triggerWebhooks(order.profileId, "order.paid", {
    orderId: order.id,
    amountCents: order.amountCents,
    currency: order.currency,
    provider: "razorpay",
    couponCode: order.couponCode,
  });

  return NextResponse.json({ ok: true, orderId: order.id });
}
