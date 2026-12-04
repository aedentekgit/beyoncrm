import "server-only";
import { NextResponse } from "next/server";
import { mutate, now, read } from "./db";
import { liveSchema } from "./crm";
import { plan } from "./plans";
import { hashKey, keyFromHeader, overLimit } from "./api-core";
import type { Crm, Field, Module } from "./types";

/**
 * REST API (/api/v1/…). A key belongs to one CRM and acts like an admin of it: it reads every field
 * (encrypted ones decrypted) and writes records. Keys need the Pro plan or higher and a live CRM.
 */
const g = globalThis as unknown as { __bcrmApiRate?: Map<string, { n: number; start: number }> };
const rate = (g.__bcrmApiRate ??= new Map());
export const PER_MINUTE = 120;

export const apiError = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status });

export type ApiAuth = { crm: Crm; keyId: string };

export async function authenticate(req: Request): Promise<ApiAuth | NextResponse> {
  const key = keyFromHeader(req.headers.get("authorization"));
  if (!key) return apiError(401, "unauthorized", "Send your API key as: Authorization: Bearer bcrm_…");
  const hash = hashKey(key);
  const crm = read().crms.find((c) => c.apiKeys?.some((k) => k.hash === hash));
  const k = crm?.apiKeys?.find((x) => x.hash === hash);
  if (!crm || !k) return apiError(401, "unauthorized", "This API key isn't valid. It may have been revoked.");
  if (!plan(crm.plan).api) return apiError(403, "plan", "The API needs the Pro plan or higher.");
  if (crm.suspended) return apiError(403, "suspended", "This CRM is suspended.");
  if (crm.status !== "live") return apiError(403, "not_live", "Publish this CRM before using the API.");
  if (overLimit(rate, k.id, PER_MINUTE)) return apiError(429, "rate_limited", `Up to ${PER_MINUTE} requests a minute per key.`);
  // Note when the key was last used, at most once a minute.
  if (!k.lastUsedAt || Date.now() - Date.parse(k.lastUsedAt) > 60_000) {
    await mutate((db) => { const x = db.crms.find((c) => c.id === crm.id)?.apiKeys?.find((y) => y.id === k.id); if (x) x.lastUsedAt = now(); });
  }
  return { crm, keyId: k.id };
}

export const moduleFor = (crm: Crm, key: string): Module | undefined => liveSchema(crm).modules.find((m) => m.key === key);

export function fieldJson(f: Field) {
  return { key: f.key, label: f.label, type: f.type, required: !!f.required, encrypted: !!f.sensitive, ...(f.options && { options: f.options }), ...(f.relation && { relation: f.relation }) };
}

/** JSON values to the strings the record validator expects. */
export function toInput(mod: Module, body: Record<string, unknown>): { input: Record<string, string>; fields: Field[]; unknown: string[] } {
  const input: Record<string, string> = {};
  const fields: Field[] = [];
  const unknown: string[] = [];
  for (const [k, v] of Object.entries(body)) {
    const f = mod.fields.find((x) => x.key === k);
    if (!f) { unknown.push(k); continue; }
    fields.push(f);
    if (v == null) input[k] = "";
    else if (Array.isArray(v)) input[k] = v.map(String).join(";");
    else if (typeof v === "boolean") input[k] = v ? "true" : "";
    else input[k] = String(v);
  }
  return { input, fields, unknown };
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (text.length > 200_000) return null;
  try {
    const j = JSON.parse(text);
    if (!j || typeof j !== "object" || Array.isArray(j)) return null;
    // Accept { "data": { … } } or the fields at the top level.
    return (j.data && typeof j.data === "object" && !Array.isArray(j.data) ? j.data : j) as Record<string, unknown>;
  } catch { return null; }
}
