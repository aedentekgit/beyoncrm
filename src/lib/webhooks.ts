import "server-only";
import dns from "node:dns/promises";
import { mutate, now } from "./db";
import { decryptField } from "./crypto";
import { signBody, webhookUrlProblem } from "./api-core";
import { plan } from "./plans";
import type { Crm, CrmRecord, Module, Webhook, WebhookEvent } from "./types";

/** A record as the API and webhooks show it: encrypted fields decrypted, multi-select as arrays. */
export function recordJson(crm: Crm, rec: CrmRecord) {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec.data)) data[k] = typeof v === "string" ? decryptField(crm.id, v) : v;
  return { id: rec.id, data, owner: rec.owner ?? rec.createdBy, createdAt: rec.createdAt, updatedAt: rec.updatedAt, createdBy: rec.createdBy };
}

const PRIVATE = /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;

/** The host must also resolve to public addresses (a public name can point at a private IP). */
async function resolvesPublic(url: string) {
  const host = new URL(url).hostname;
  const ips = await dns.resolve4(host).catch(() => [] as string[]);
  return ips.length > 0 && !ips.some((ip) => PRIVATE.test(ip));
}

export async function deliver(crm: Crm, hook: Webhook, event: WebhookEvent | "ping", payload: unknown): Promise<number | "error"> {
  let status: number | "error" = "error";
  try {
    if (webhookUrlProblem(hook.url) || !(await resolvesPublic(hook.url))) throw new Error("blocked");
    const body = JSON.stringify({ event, crm: { id: crm.id, slug: crm.slug }, at: now(), data: payload });
    const res = await fetch(hook.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "BeyonCRM-Webhooks/1", "X-BeyonCRM-Event": event, "X-BeyonCRM-Signature": signBody(hook.secret, body) },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });
    status = res.status;
  } catch {
    status = "error";
  }
  await mutate((db) => {
    const h = db.crms.find((c) => c.id === crm.id)?.webhooks?.find((x) => x.id === hook.id);
    if (h) { h.lastStatus = status; h.lastAt = now(); }
  }).catch(() => undefined);
  return status;
}

/**
 * Tells every enabled webhook that listens for `event`. Never awaited by callers' main work
 * beyond queuing: a slow endpoint doesn't slow the CRM down.
 */
export function emitRecordEvent(crm: Crm, mod: Module, event: WebhookEvent, rec: CrmRecord) {
  if (!plan(crm.plan).api) return;
  const hooks = (crm.webhooks ?? []).filter((h) => h.enabled && h.events.includes(event));
  if (!hooks.length) return;
  const payload = { module: mod.key, record: event === "record.deleted" ? { id: rec.id } : recordJson(crm, rec) };
  for (const h of hooks) void deliver(crm, h, event, payload);
}
