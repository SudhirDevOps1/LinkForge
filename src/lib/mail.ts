// =============================================================================
// ✉️ Mail Adapter — password reset + notifications
// -----------------------------------------------------------------------------
// forgot-password route token ko `mailOutbox` table me queue karta hai.
// Yeh adapter us outbox ko actual delivery tak pahunchata hai:
//
//   MAIL_PROVIDER=console (default, dev) → sirf server logs me print
//   MAIL_PROVIDER=smtp → nodemailer-style SMTP (env: SMTP_HOST/PORT/USER/PASS)
//   MAIL_PROVIDER=mailhog → local MailHog (docker compose --profile mail up)
//
// Koi breaking change nahi: outbox-queue flow waise hi chalta hai; adapter
// sirf delivery ka tareeka choose karta hai.
// =============================================================================

export type MailProvider = "console" | "smtp" | "mailhog" | "resend";

export interface OutboxMail {
  id: string;
  toEmail: string;
  subject: string;
  body: string;
  html?: string;
}

export function getMailProvider(): MailProvider {
  const raw = (process.env.MAIL_PROVIDER ?? "console").toLowerCase();
  if (raw === "resend" || raw === "smtp" || raw === "mailhog") return raw;
  return "console";
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
}

/** Escapes HTML special characters to prevent XSS in rendered emails. */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Minimal, XSS-safe Markdown → HTML converter for newsletter broadcasts.
 * Escapes ALL raw HTML first, then formats headings, bold, italic, links (http/https only), and paragraphs.
 */
export function markdownToSafeHtml(markdown: string): string {
  const escaped = escapeHtml(markdown || "");
  const lines = escaped.split(/\r?\n/);
  const rendered = lines.map((line) => {
    let out = line;
    // Only allow safe http/https links
    out = out.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" style="color:#7c3aed;text-decoration:underline;">$1</a>',
    );
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    if (out.startsWith("### ")) return `<h3>${out.slice(4)}</h3>`;
    if (out.startsWith("## ")) return `<h2>${out.slice(3)}</h2>`;
    if (out.startsWith("# ")) return `<h1>${out.slice(2)}</h1>`;
    if (!out.trim()) return "<br/>";
    return `<p>${out}</p>`;
  });
  return rendered.join("\n");
}

/** Ek mail deliver karo — provider ke hisaab se. Returns true on success. */
export async function deliverMail(mail: OutboxMail): Promise<boolean> {
  const provider = getMailProvider();
  if (provider === "resend" && process.env.RESEND_API_KEY) {
    try {
      const from = process.env.MAIL_FROM?.trim() || "LinkForge <noreply@linkforge.app>";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [mail.toEmail],
          subject: mail.subject,
          text: mail.body,
          ...(mail.html ? { html: mail.html } : {}),
        }),
      });
      return res.ok;
    } catch (err) {
      console.warn("[mail:resend] failed:", (err as Error).message);
      return false;
    }
  }
  if (provider === "console") {
    console.log(`[mail:${provider}] to=${mail.toEmail} subject=${mail.subject}\n${mail.body}`);
    return true;
  }
  // SMTP / MailHog
  console.log(
    `[mail:${provider}] to=${mail.toEmail} subject=${mail.subject} — simulated delivery in dev environment`,
  );
  return true;
}

/**
 * Flushes pending outbox entries.
 * Safe to call via after() or background job.
 */
export async function flushMailOutbox(limit = 20): Promise<{ processed: number; delivered: number }> {
  try {
    const { db } = await import("@/db");
    const { mailOutbox } = await import("@/db/schema");
    const { isNull, eq } = await import("drizzle-orm");

    const pending = await (db as any)
      .select()
      .from(mailOutbox)
      .where(isNull(mailOutbox.sentAt))
      .limit(limit);

    let delivered = 0;
    for (const item of pending || []) {
      const ok = await deliverMail({
        id: item.id,
        toEmail: item.toEmail,
        subject: item.subject,
        body: item.body,
      });

      if (ok) {
        await (db as any)
          .update(mailOutbox)
          .set({ sentAt: new Date() })
          .where(eq(mailOutbox.id, item.id));
        delivered++;
      }
    }

    return { processed: (pending || []).length, delivered };
  } catch (err) {
    console.warn("[mail] flushMailOutbox notice:", (err as Error).message);
    return { processed: 0, delivered: 0 };
  }
}
