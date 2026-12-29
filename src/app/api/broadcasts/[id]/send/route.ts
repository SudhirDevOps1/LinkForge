// 📣 POST /api/broadcasts/[id]/send — Deliver broadcast to active subscribers
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { autoMigrate } from "@/db/auto-migrate";
import { broadcasts, subscribers } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimit, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { decryptEmail } from "@/lib/db-cipher";
import { deliverMail, markdownToSafeHtml } from "@/lib/mail";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await guardRateLimit(req, "broadcasts:send", 10);
  await autoMigrate();
  const { profile } = await requireUser();
  if (!profile) throw new ApiError(404, "Profile not found");
  const { id } = await ctx.params;

  const [campaign] = await db
    .select()
    .from(broadcasts)
    .where(and(eq(broadcasts.id, id), eq(broadcasts.profileId, profile.id)))
    .limit(1);

  if (!campaign) throw new ApiError(404, "Broadcast not found");
  if (campaign.status === "sent") {
    throw new ApiError(400, "This broadcast has already been sent");
  }

  const activeSubs = await db
    .select()
    .from(subscribers)
    .where(and(eq(subscribers.profileId, profile.id), eq(subscribers.status, "active")))
    .limit(500);

  await db
    .update(broadcasts)
    .set({ status: "sending", recipientCount: activeSubs.length })
    .where(eq(broadcasts.id, campaign.id));

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  let sentCount = 0;
  let failedCount = 0;

  for (const sub of activeSubs) {
    let unsubToken = sub.unsubscribeToken;
    if (!unsubToken) {
      unsubToken = randomToken(16);
      await db
        .update(subscribers)
        .set({ unsubscribeToken: unsubToken })
        .where(eq(subscribers.id, sub.id));
    }
    const unsubUrl = `${appUrl}/api/subscribe/unsubscribe?token=${unsubToken}`;
    const bodyText = `${campaign.bodyMarkdown}\n\n---\nUnsubscribe: ${unsubUrl}`;
    const bodyHtml = `${markdownToSafeHtml(campaign.bodyMarkdown)}<hr style="margin:24px 0;border:none;border-top:1px solid #e4e4e7"/><p style="font-size:12px;color:#71717a;">You received this from ${profile.displayName}. <a href="${unsubUrl}">Unsubscribe</a></p>`;

    const ok = await deliverMail({
      id: `${campaign.id}:${sub.id}`,
      toEmail: decryptEmail(sub.email),
      subject: campaign.subject,
      body: bodyText,
      html: bodyHtml,
    });
    if (ok) sentCount++;
    else failedCount++;
  }

  const [updated] = await db
    .update(broadcasts)
    .set({
      status: "sent",
      recipientCount: activeSubs.length,
      sentCount,
      failedCount,
      sentAt: new Date(),
    })
    .where(eq(broadcasts.id, campaign.id))
    .returning();

  return json({ broadcast: updated });
});
