import "server-only";
import { config } from "./config";
import type { PlanId } from "./types";

/**
 * Paddle Billing (v2). Keys and price IDs come from Admin › Integrations (or .env).
 * Sandbox or live is worked out from the key itself: pdl_sdbx_apikey_… is sandbox.
 */
export type PaidPlan = Exclude<PlanId, "free">;

const PRICE_KEY = { starter: "PADDLE_PRICE_STARTER", pro: "PADDLE_PRICE_PRO", business: "PADDLE_PRICE_BUSINESS" } as const;

export const paddleSandbox = () => (config("PADDLE_API_KEY") ?? "").startsWith("pdl_sdbx_");
const base = () => (paddleSandbox() ? "https://sandbox-api.paddle.com" : "https://api.paddle.com");

/** Ready to take payments: API key, client-side token and every plan's price. */
export const paddleEnabled = () =>
  !!config("PADDLE_API_KEY") && !!config("PADDLE_CLIENT_TOKEN") && Object.values(PRICE_KEY).every((k) => !!config(k));

export const paddlePriceFor = (plan: PaidPlan) => config(PRICE_KEY[plan]);

/** Which plan a Paddle price ID stands for. */
export function planForPrice(priceId: string | undefined): PaidPlan | null {
  if (!priceId) return null;
  for (const plan of Object.keys(PRICE_KEY) as PaidPlan[]) if (config(PRICE_KEY[plan]) === priceId) return plan;
  return null;
}

export class PaddleError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

/** One call to the Paddle API. Errors come back as PaddleError with Paddle's own explanation. */
export async function paddle<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const key = config("PADDLE_API_KEY");
  if (!key) throw new PaddleError("Paddle isn't connected. An admin adds the API key in Admin › Integrations.", 0);
  const res = await fetch(base() + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; error?: { code?: string; detail?: string } };
  if (!res.ok) throw new PaddleError(json.error?.detail || `Paddle answered ${res.status}`, res.status, json.error?.code);
  return json.data as T;
}

/**
 * Starts a checkout: creates a transaction for the plan's price, tagged with the CRM, and
 * returns its id. The buyer then pays on our /pay page, where Paddle.js opens the checkout.
 * Paddle requires a "default payment link" (Checkout settings) before any transaction can be made.
 */
export async function paddleCheckout(crmId: string, plan: PaidPlan, origin: string): Promise<string> {
  const priceId = paddlePriceFor(plan);
  if (!priceId) throw new PaddleError(`The Paddle price for ${plan} isn't set.`, 0);
  const txn = await paddle<{ id: string }>("POST", "/transactions", {
    items: [{ price_id: priceId, quantity: 1 }],
    custom_data: { crmId, plan },
    checkout: { url: `${origin}/pay` },
  });
  return txn.id;
}

/** Moves an existing subscription to another paid plan, charging or crediting the difference now. */
export function paddleChangePlan(subscriptionId: string, plan: PaidPlan) {
  return paddle("PATCH", `/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    items: [{ price_id: paddlePriceFor(plan), quantity: 1 }],
    proration_billing_mode: "prorated_immediately",
  });
}

/** Cancels at the end of the period that's already paid for. */
export function paddleCancel(subscriptionId: string) {
  return paddle<{ scheduled_change?: { effective_at?: string } | null }>("POST", `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, { effective_from: "next_billing_period" });
}

/** A short-lived link to Paddle's customer portal: invoices, payment method, cancel. */
export async function paddlePortal(customerId: string, subscriptionId?: string): Promise<string> {
  const s = await paddle<{ urls: { general: { overview: string } } }>("POST", `/customers/${encodeURIComponent(customerId)}/portal-sessions`,
    subscriptionId ? { subscription_ids: [subscriptionId] } : {});
  return s.urls.general.overview;
}

export { verifyPaddleSignature } from "./paddle-signature";
