// 🔁 POST /api/webhooks/deliveries/[id]/replay — Manual webhook replay
import { ApiError, assertSameOrigin, guardRateLimit, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { replayWebhookDelivery } from "@/lib/webhooks";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "webhooks:replay", 20);
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;

  const result = await replayWebhookDelivery(id, profile.id);
  if (!result.found) throw new ApiError(404, "Webhook delivery not found");
  return json(result);
});
