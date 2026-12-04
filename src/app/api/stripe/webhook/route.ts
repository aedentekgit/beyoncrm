import { NextResponse } from "next/server";
import { verifyStripeSignature } from "@/lib/integrations";
import { config } from "@/lib/config";
import { updateCrm } from "@/lib/crm";
import { audit } from "@/lib/audit";
import type { PlanId } from "@/lib/types";

export async function POST(req: Request) {
  const secret = config("STRIPE_WEBHOOK_SECRET");
  const payload = await req.text();
  if (!secret || !verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret)) return NextResponse.json({ error: "bad signature" }, { status: 400 });
  const evt = JSON.parse(payload) as { type: string; data: { object: { metadata?: Record<string, string>; status?: string } } };
  const meta = evt.data.object.metadata ?? {};
  const crmId = meta.crmId;
  if (!crmId) return NextResponse.json({ ok: true });
  let next: PlanId | null = null;
  if (evt.type === "checkout.session.completed" || evt.type === "customer.subscription.updated") next = (meta.plan as PlanId) ?? null;
  if (evt.type === "customer.subscription.deleted" || evt.data.object.status === "canceled") next = "free";
  if (next && ["free", "starter", "pro", "business"].includes(next)) {
    await updateCrm(crmId, (c) => void (c.plan = next!)).catch(() => null);
    await audit(crmId, "stripe", "plan.changed", next, { event: evt.type });
  }
  return NextResponse.json({ ok: true });
}
