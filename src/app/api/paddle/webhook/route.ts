import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { config } from "@/lib/config";
import { mutate, now, read } from "@/lib/db";
import { planForPrice, verifyPaddleSignature } from "@/lib/paddle";
import type { PlanId } from "@/lib/types";

/**
 * Paddle notifications. In Paddle › Developer tools › Notifications, add a destination with this URL
 * (/api/paddle/webhook) and these events: transaction.completed, subscription.created,
 * subscription.activated, subscription.updated, subscription.past_due, subscription.paused,
 * subscription.resumed, subscription.canceled. Paste its secret key into Admin › Integrations.
 *
 * The CRM is found from custom_data.crmId, or from the subscription id saved earlier, so it works
 * whichever event arrives first. Plans come from the price ID, never from anything the buyer sends.
 */
type Data = {
  id?: string;
  status?: string;
  customer_id?: string;
  subscription_id?: string | null;
  custom_data?: { crmId?: string; plan?: string } | null;
  items?: { price?: { id?: string } }[];
  scheduled_change?: { action?: string; effective_at?: string } | null;
};

export async function POST(req: Request) {
  const secret = config("PADDLE_WEBHOOK_SECRET");
  const raw = await req.text();
  if (!secret || !verifyPaddleSignature(raw, req.headers.get("paddle-signature"), secret)) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }
  let evt: { event_type?: string; event_id?: string; data?: Data };
  try { evt = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const type = evt.event_type ?? "";
  const d = evt.data ?? {};
  if (!type.startsWith("subscription.") && type !== "transaction.completed") return NextResponse.json({ ok: true });

  const subscriptionId = type === "transaction.completed" ? d.subscription_id ?? undefined : d.id;
  const crm = read().crms.find((c) => (d.custom_data?.crmId && c.id === d.custom_data.crmId) || (subscriptionId && c.billing?.subscriptionId === subscriptionId));
  // Not ours (another product on the same Paddle account, or a deleted CRM): acknowledge and stop.
  if (!crm) return NextResponse.json({ ok: true });

  const paid = planForPrice(d.items?.[0]?.price?.id);
  const status = type === "transaction.completed" ? "active" : d.status ?? "";
  // Active, trialing and past-due keep the paid plan (Paddle retries the card); paused and canceled drop to Free.
  let next: PlanId | null = null;
  if (["active", "trialing", "past_due"].includes(status) && paid) next = paid;
  if (status === "paused" || status === "canceled" || type === "subscription.canceled") next = "free";

  const before = crm.plan;
  await mutate((db) => {
    const c = db.crms.find((x) => x.id === crm.id);
    if (!c) return;
    // Don't let a late event for an old subscription overwrite a newer one.
    if (subscriptionId && c.billing?.subscriptionId && c.billing.subscriptionId !== subscriptionId && c.billing.status !== "canceled" && next === "free") return;
    c.billing = {
      provider: "paddle",
      subscriptionId: subscriptionId ?? c.billing?.subscriptionId,
      customerId: d.customer_id ?? c.billing?.customerId,
      status: next === "free" && type === "subscription.canceled" ? "canceled" : status || c.billing?.status,
      cancelsAt: d.scheduled_change?.action === "cancel" ? d.scheduled_change.effective_at : undefined,
      updatedAt: now(),
    };
    if (next) c.plan = next;
    c.updatedAt = now();
  });
  if (next && next !== before) await audit(crm.id, "paddle", "plan.changed", next, { event: type, from: before });
  else await audit(crm.id, "paddle", "billing.updated", status, { event: type });
  return NextResponse.json({ ok: true });
}
