import "server-only";
import crypto from "node:crypto";
import type { Crm, PlanId } from "./types";
import { config } from "./config";

// ---- Stripe (REST, no SDK) ------------------------------------------------------
export const stripeEnabled = () => !!config("STRIPE_SECRET_KEY");

const PRICE_ENV: Record<Exclude<PlanId, "free">, "STRIPE_PRICE_STARTER" | "STRIPE_PRICE_PRO" | "STRIPE_PRICE_BUSINESS"> = {
  starter: "STRIPE_PRICE_STARTER",
  pro: "STRIPE_PRICE_PRO",
  business: "STRIPE_PRICE_BUSINESS",
};

export async function stripeCheckout(crm: Crm, planId: Exclude<PlanId, "free">, email: string, origin: string): Promise<string> {
  const price = config(PRICE_ENV[planId]);
  if (!price) throw new Error(`The Stripe price for this plan isn't set. An admin adds it in Admin › Integrations.`);
  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    customer_email: email,
    client_reference_id: crm.id,
    "metadata[crmId]": crm.id,
    "metadata[plan]": planId,
    "subscription_data[metadata][crmId]": crm.id,
    "subscription_data[metadata][plan]": planId,
    success_url: `${origin}/app/crm/${crm.id}/billing?status=success`,
    cancel_url: `${origin}/app/crm/${crm.id}/billing?status=cancelled`,
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${config("STRIPE_SECRET_KEY")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await res.json()) as { url?: string; error?: { message: string } };
  if (!res.ok || !json.url) throw new Error(json.error?.message || "Stripe checkout failed");
  return json.url;
}

/** Verify a Stripe-Signature header (v1 scheme, 5 minute tolerance). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export { totalumEnabled } from "./totalum";
