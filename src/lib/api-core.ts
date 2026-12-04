import crypto from "node:crypto";

/** Pure helpers for API keys and webhooks. Tests import this file directly. */

export const API_KEY_PREFIX = "bcrm_";
export const newApiKey = () => API_KEY_PREFIX + crypto.randomBytes(24).toString("base64url");
export const hashKey = (key: string) => crypto.createHash("sha256").update(key).digest("hex");

/** "Bearer bcrm_…" or the raw key. */
export function keyFromHeader(h: string | null): string | null {
  if (!h) return null;
  const k = h.replace(/^Bearer\s+/i, "").trim();
  return k.startsWith(API_KEY_PREFIX) && k.length > 20 ? k : null;
}

/** HMAC-SHA256 of the body, sent as X-BeyonCRM-Signature: sha256=<hex>. */
export const signBody = (secret: string, body: string) => `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;

const PRIVATE_V4 = [/^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];

/**
 * Webhook targets must be public https URLs, so a CRM owner can't point the server at itself
 * or at a private network. Returns an error message, or null when the URL is fine.
 */
export function webhookUrlProblem(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw); } catch { return "Enter a full URL, starting with https://"; }
  if (u.protocol !== "https:") return "Webhook URLs must start with https://";
  if (u.username || u.password) return "Leave the user name and password out of the URL";
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return "Webhook URLs must be on the public internet";
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) && PRIVATE_V4.some((r) => r.test(h))) return "Webhook URLs must be on the public internet";
  if (h.includes(":") && (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80"))) return "Webhook URLs must be on the public internet";
  return null;
}

/** Simple fixed-window limit: true when `key` has used `max` calls in the current minute. */
export function overLimit(table: Map<string, { n: number; start: number }>, key: string, max: number, nowMs = Date.now()) {
  const w = table.get(key);
  if (!w || nowMs - w.start >= 60_000) { table.set(key, { n: 1, start: nowMs }); return false; }
  w.n++;
  return w.n > max;
}
