import "server-only";
import { headers } from "next/headers";
import { config } from "./config";

/**
 * Outgoing email. Uses Resend's HTTP API when RESEND_API_KEY is set (no extra dependency).
 * Without it nothing is sent: in development the message (with its link) is logged and callers
 * may show the link on screen so every flow can be tested locally; in production only the
 * fact that mail isn't configured is logged, never the link.
 */
export const mailEnabled = () => !!config("RESEND_API_KEY");
export const isDev = () => process.env.NODE_ENV !== "production";

export interface Mail {
  to: string;
  subject: string;
  /** Plain text body. Lines are turned into simple HTML; a line that is only a URL becomes a button. */
  text: string;
  /** Replies go here (e.g. the teammate who wrote the email). */
  replyTo?: string;
  /** Display name for the sender; the address stays MAIL_FROM's. */
  fromName?: string;
}

/** MAIL_FROM with another display name: "Asha via Acme CRM <no-reply@…>". */
function fromWith(from: string, name?: string) {
  if (!name) return from;
  const addr = from.match(/<([^>]+)>/)?.[1] ?? from.trim();
  return `${name.replace(/["<>\r\n]/g, "").slice(0, 80)} <${addr}>`;
}

export async function sendMail(m: Mail): Promise<{ sent: boolean; error?: string }> {
  const key = config("RESEND_API_KEY");
  if (!key) {
    if (isDev()) console.info(`[mail] Email isn't configured (Admin › Integrations or RESEND_API_KEY). Would send to ${m.to}: "${m.subject}"\n${m.text}\n`);
    else console.warn(`[mail] Email isn't configured; "${m.subject}" was not sent.`);
    return { sent: false };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromWith(config("MAIL_FROM") || "BeyonCRM <no-reply@beyoncrm.app>", m.fromName),
        ...(m.replyTo && { reply_to: [m.replyTo] }),
        to: [m.to],
        subject: m.subject,
        text: m.text,
        html: toHtml(m.text),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`[mail] provider returned ${res.status} for "${m.subject}"`);
      return { sent: false, error: `Email provider returned ${res.status}` };
    }
    return { sent: true };
  } catch (e) {
    console.error(`[mail] send failed for "${m.subject}": ${(e as Error).message}`);
    return { sent: false, error: (e as Error).message };
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function toHtml(text: string) {
  const body = text
    .split("\n")
    .map((line) =>
      /^https?:\/\/\S+$/.test(line.trim())
        ? `<p style="margin:20px 0"><a href="${esc(line.trim())}" style="background:#3355ff;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">Open link</a><br><span style="font-size:12px;color:#6b7280;word-break:break-all">${esc(line.trim())}</span></p>`
        : line.trim() ? `<p style="margin:0 0 12px">${esc(line)}</p>` : "",
    )
    .join("");
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.5;color:#0b0d12;max-width:520px">${body}</div>`;
}

/** Absolute base URL for links in emails: NEXT_PUBLIC_APP_URL, else the current request's host. */
export async function appUrl(): Promise<string> {
  const env = process.env.NEXT_PUBLIC_APP_URL;
  if (env) return env.replace(/\/$/, "");
  // Background jobs run outside a request, where there are no headers to read.
  const h = await headers().catch(() => null);
  if (!h) return `http://localhost:${process.env.PORT || 3000}`;
  return `${h.get("x-forwarded-proto") || "http"}://${h.get("host") || "localhost:3000"}`;
}
