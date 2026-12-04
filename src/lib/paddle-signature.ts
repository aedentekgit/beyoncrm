import crypto from "node:crypto";

/**
 * Checks a Paddle-Signature header ("ts=…;h1=…"): HMAC-SHA256 of "<ts>:<raw body>" with the
 * webhook secret, as hex. Several h1 values can appear while a secret is being rotated.
 * Allows 5 minutes of clock difference (Paddle's own SDKs use 5 seconds; servers drift).
 * No server-only imports, so it can be unit-tested.
 */
export function verifyPaddleSignature(raw: string, header: string | null, secret: string, toleranceSec = 300, nowSec = Date.now() / 1000): boolean {
  if (!header || !secret) return false;
  const parts = header.split(";").map((p) => {
    const i = p.indexOf("=");
    return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as const;
  });
  const ts = parts.find(([k]) => k === "ts")?.[1];
  const sigs = parts.filter(([k]) => k === "h1").map(([, v]) => v);
  if (!ts || !/^\d+$/.test(ts) || !sigs.length || Math.abs(nowSec - Number(ts)) > toleranceSec) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${ts}:${raw}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
