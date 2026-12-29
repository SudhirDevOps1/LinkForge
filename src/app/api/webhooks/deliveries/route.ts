// 📨 GET /api/webhooks/deliveries — Owner-only webhook audit logs
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { webhookDeliveries } from "@/db/schema";
import { ApiError, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";

export const GET = handle(async (req: Request) => {
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");

  const statusParam = new URL(req.url).searchParams.get("status") ?? "all";
  const conditions = [eq(webhookDeliveries.profileId, profile.id)];
  if (statusParam === "success" || statusParam === "failed") {
    conditions.push(eq(webhookDeliveries.status, statusParam));
  }

  const rows = await db
    .select()
    .from(webhookDeliveries)
    .where(and(...conditions))
    .orderBy(desc(webhookDeliveries.createdAt))
    .limit(100);

  return json({ deliveries: rows });
});
