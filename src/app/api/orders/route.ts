// 🛒 GET /api/orders — Owner-only orders list, revenue stats & CSV export
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { orders } from "@/db/schema";
import { ApiError, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { csvCell } from "@/lib/csv";
import { decryptEmail } from "@/lib/db-cipher";

export const GET = handle(async (req: Request) => {
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.profileId, profile.id))
    .orderBy(desc(orders.createdAt))
    .limit(500);

  const isCsv = new URL(req.url).searchParams.get("export") === "csv";
  if (isCsv) {
    const header = ["Order ID", "Buyer Email", "Amount (minor)", "Currency", "Status", "Provider", "Coupon", "Created At"];
    const lines = [
      header.map(csvCell).join(","),
      ...rows.map((r) =>
        [
          r.id,
          decryptEmail(r.buyerEmail),
          r.amountCents,
          r.currency,
          r.status,
          r.provider,
          r.couponCode ?? "",
          r.createdAt.toISOString(),
        ]
          .map(csvCell)
          .join(","),
      ),
    ];
    return new Response(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="orders-${profile.slug}-${Date.now()}.csv"`,
      },
    });
  }

  const paid = rows.filter((r) => r.status === "paid");
  const grossRevenueCents = paid.reduce((sum, r) => sum + r.amountCents, 0);

  return json({
    orders: rows.map((r) => ({
      id: r.id,
      linkId: r.linkId,
      bumpLinkId: r.bumpLinkId,
      buyerEmail: decryptEmail(r.buyerEmail),
      amountCents: r.amountCents,
      currency: r.currency,
      status: r.status,
      provider: r.provider,
      couponCode: r.couponCode,
      downloadCount: r.downloadCount,
      paidAt: r.paidAt,
      createdAt: r.createdAt,
    })),
    stats: {
      totalOrders: rows.length,
      paidOrders: paid.length,
      grossRevenueCents,
    },
  });
});
