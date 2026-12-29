// 🌐 GET /api/v1/analytics?days=7|30|90 — REST API v1 analytics summary
import { guardV1 } from "@/lib/api-key-auth";
import { v1Options } from "@/lib/api-v1";
import { getAnalyticsSummary } from "@/lib/analytics";
import { json } from "@/lib/api";

export const OPTIONS = (req: Request) => v1Options(req);

export const GET = async (req: Request) => {
  const g = await guardV1(req, { limit: 30 });
  if ("error" in g) return g.error;

  const daysParam = Number(new URL(req.url).searchParams.get("days") ?? 7);
  const days = [7, 30, 90].includes(daysParam) ? daysParam : 7;
  const summary = await getAnalyticsSummary(g.ctx.profile.id, days);
  return json(summary, { headers: g.headers });
};
