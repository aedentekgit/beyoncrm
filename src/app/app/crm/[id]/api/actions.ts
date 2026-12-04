"use server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireCrmOwner } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { id, now } from "@/lib/db";
import { updateCrm } from "@/lib/crm";
import { plan } from "@/lib/plans";
import { hashKey, newApiKey, webhookUrlProblem } from "@/lib/api-core";
import { deliver } from "@/lib/webhooks";
import type { WebhookEvent } from "@/lib/types";

export type SecretState = { error?: string; ok?: string; secret?: string } | undefined;
const page = (crmId: string) => revalidatePath(`/app/crm/${crmId}/api`);
const EVENTS: WebhookEvent[] = ["record.created", "record.updated", "record.deleted"];

export async function createKey(_: SecretState, fd: FormData): Promise<SecretState> {
  const { user, crm } = await requireCrmOwner(String(fd.get("crmId")));
  if (!plan(crm.plan).api) return { error: "The API needs the Pro plan or higher." };
  if ((crm.apiKeys?.length ?? 0) >= 10) return { error: "A CRM can have up to 10 API keys. Revoke one first." };
  const name = String(fd.get("name") || "").trim().slice(0, 40) || "API key";
  const key = newApiKey();
  const kid = id("key_");
  await updateCrm(crm.id, (c) => void (c.apiKeys ??= []).push({ id: kid, name, prefix: key.slice(0, 12), hash: hashKey(key), createdAt: now(), createdBy: user.email }));
  await audit(crm.id, user.email, "api.key_created", kid, { name });
  page(crm.id);
  return { ok: `“${name}” created. Copy it now: it won't be shown again.`, secret: key };
}

export async function revokeKey(crmId: string, keyId: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  await updateCrm(crm.id, (c) => void (c.apiKeys = (c.apiKeys ?? []).filter((k) => k.id !== keyId)));
  await audit(crm.id, user.email, "api.key_revoked", keyId);
  page(crm.id);
}

export async function addWebhook(_: SecretState, fd: FormData): Promise<SecretState> {
  const { user, crm } = await requireCrmOwner(String(fd.get("crmId")));
  if (!plan(crm.plan).api) return { error: "Webhooks need the Pro plan or higher." };
  if ((crm.webhooks?.length ?? 0) >= 10) return { error: "A CRM can have up to 10 webhooks." };
  const url = String(fd.get("url") || "").trim();
  const problem = webhookUrlProblem(url);
  if (problem) return { error: problem };
  const events = fd.getAll("events").map(String).filter((e): e is WebhookEvent => EVENTS.includes(e as WebhookEvent));
  if (!events.length) return { error: "Pick at least one event." };
  const secret = `whsec_${crypto.randomBytes(24).toString("base64url")}`;
  const wid = id("wh_");
  await updateCrm(crm.id, (c) => void (c.webhooks ??= []).push({ id: wid, url, events, secret, enabled: true, createdAt: now() }));
  await audit(crm.id, user.email, "webhook.created", wid, { url, events });
  page(crm.id);
  return { ok: "Webhook added. Use this signing secret to check deliveries; it won't be shown again.", secret };
}

export async function toggleWebhook(crmId: string, wid: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  let on: boolean | undefined;
  await updateCrm(crm.id, (c) => { const h = c.webhooks?.find((x) => x.id === wid); if (h) on = h.enabled = !h.enabled; });
  if (on !== undefined) await audit(crm.id, user.email, on ? "webhook.enabled" : "webhook.paused", wid);
  page(crm.id);
}

export async function deleteWebhook(crmId: string, wid: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  await updateCrm(crm.id, (c) => void (c.webhooks = (c.webhooks ?? []).filter((x) => x.id !== wid)));
  await audit(crm.id, user.email, "webhook.deleted", wid);
  page(crm.id);
}

/** Sends a "ping" delivery so the owner can check their endpoint. */
export async function testWebhook(crmId: string, wid: string) {
  const { crm } = await requireCrmOwner(crmId);
  const h = crm.webhooks?.find((x) => x.id === wid);
  if (h) await deliver(crm, h, "ping", { message: "Test delivery from BeyonCRM" });
  page(crm.id);
}
