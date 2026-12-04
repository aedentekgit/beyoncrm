import { NextResponse } from "next/server";
import { apiError, authenticate, moduleFor, readJson, toInput } from "@/lib/api";
import { audit } from "@/lib/audit";
import { coerce, countRecords, listRecords, recordTitle, teamEmails } from "@/lib/crm";
import { id, mutate, now, read } from "@/lib/db";
import { plan } from "@/lib/plans";
import { findDuplicate } from "@/lib/records-core";
import { runAutomations } from "@/lib/automations";
import { emitRecordEvent, recordJson } from "@/lib/webhooks";
import type { CrmRecord } from "@/lib/types";

type P = { params: Promise<{ module: string }> };

/**
 * GET  /api/v1/records/:module  ?limit=1-100 &page=1 &updated_since=ISO &q=text
 * POST /api/v1/records/:module  { "data": { field: value } }   (?allow_duplicate=1 to skip the email/phone check)
 */
export async function GET(req: Request, { params }: P) {
  const auth = await authenticate(req);
  if (auth instanceof NextResponse) return auth;
  const mod = moduleFor(auth.crm, (await params).module);
  if (!mod) return apiError(404, "not_found", "No module with that key. GET /api/v1/modules lists them.");
  const sp = new URL(req.url).searchParams;
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit")) || 50));
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const since = sp.get("updated_since");
  const q = sp.get("q")?.toLowerCase();
  let rows = listRecords(auth.crm.id, mod.key);
  if (since && !Number.isNaN(Date.parse(since))) rows = rows.filter((r) => r.updatedAt >= new Date(since).toISOString());
  if (q) rows = rows.filter((r) => recordTitle(auth.crm, mod, r).toLowerCase().includes(q));
  const total = rows.length;
  return NextResponse.json(
    { data: rows.slice((page - 1) * limit, page * limit).map((r) => recordJson(auth.crm, r)), page, limit, total, hasMore: page * limit < total },
    { headers: { "X-Total-Count": String(total) } },
  );
}

export async function POST(req: Request, { params }: P) {
  const auth = await authenticate(req);
  if (auth instanceof NextResponse) return auth;
  const { crm } = auth;
  const mod = moduleFor(crm, (await params).module);
  if (!mod) return apiError(404, "not_found", "No module with that key.");
  const body = await readJson(req);
  if (!body) return apiError(400, "bad_json", "Send a JSON object of field keys and values.");
  const { _owner: owner, ...fieldsIn } = body as Record<string, unknown> & { _owner?: string };
  const { input, unknown } = toInput(mod, fieldsIn);
  if (unknown.length) return apiError(400, "unknown_fields", `Unknown field(s): ${unknown.join(", ")}`);
  const { data, errors } = coerce(crm, mod, input);
  if (Object.keys(errors).length) return NextResponse.json({ error: { code: "invalid", message: "Some fields are invalid.", fields: errors } }, { status: 422 });
  if (countRecords(crm.id) >= plan(crm.plan).limits.records) return apiError(403, "limit", "This CRM's record limit is reached.");
  if (new URL(req.url).searchParams.get("allow_duplicate") !== "1") {
    const dup = findDuplicate(mod, listRecords(crm.id, mod.key), data);
    if (dup) return NextResponse.json({ error: { code: "duplicate", message: `A record with this ${dup.field.label.toLowerCase()} exists.`, id: dup.record.id } }, { status: 409 });
  }
  const ownerEmail = typeof owner === "string" && teamEmails(crm).includes(owner.toLowerCase()) ? owner.toLowerCase() : read().users.find((u) => u.id === crm.ownerId)?.email.toLowerCase();
  const rec: CrmRecord = { id: id("rec_"), data, createdAt: now(), updatedAt: now(), createdBy: "api", owner: ownerEmail };
  await mutate((db) => {
    db.records[crm.id] ??= {};
    (db.records[crm.id][mod.key] ??= []).unshift(rec);
  });
  await audit(crm.id, `api:${auth.keyId}`, "record.created", `${mod.key}/${rec.id}`);
  await runAutomations(crm, mod, { kind: "created" }, rec, ownerEmail ?? "api");
  emitRecordEvent(crm, mod, "record.created", rec);
  return NextResponse.json({ data: recordJson(crm, rec) }, { status: 201 });
}
