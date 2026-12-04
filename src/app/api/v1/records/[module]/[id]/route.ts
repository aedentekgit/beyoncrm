import { NextResponse } from "next/server";
import { apiError, authenticate, moduleFor, readJson, toInput } from "@/lib/api";
import { audit } from "@/lib/audit";
import { coerce, listRecords, teamEmails } from "@/lib/crm";
import { mutate, now } from "@/lib/db";
import { dropRecordExtras, unlinkAll } from "@/lib/records";
import { runChangeAutomations } from "@/lib/automations";
import { emitRecordEvent, recordJson } from "@/lib/webhooks";

type P = { params: Promise<{ module: string; id: string }> };

async function target(req: Request, params: P["params"]) {
  const auth = await authenticate(req);
  if (auth instanceof NextResponse) return auth;
  const p = await params;
  const mod = moduleFor(auth.crm, p.module);
  if (!mod) return apiError(404, "not_found", "No module with that key.");
  const rec = listRecords(auth.crm.id, mod.key).find((r) => r.id === p.id);
  if (!rec) return apiError(404, "not_found", "No record with that id.");
  return { ...auth, mod, rec };
}

/** GET /api/v1/records/:module/:id */
export async function GET(req: Request, { params }: P) {
  const t = await target(req, params);
  if (t instanceof NextResponse) return t;
  return NextResponse.json({ data: recordJson(t.crm, t.rec) });
}

/** PATCH /api/v1/records/:module/:id  { "data": { field: value } }: changes only the fields sent ("_owner" too). */
export async function PATCH(req: Request, { params }: P) {
  const t = await target(req, params);
  if (t instanceof NextResponse) return t;
  const { crm, mod, rec } = t;
  const body = await readJson(req);
  if (!body) return apiError(400, "bad_json", "Send a JSON object of field keys and values.");
  const { _owner: owner, ...fieldsIn } = body as Record<string, unknown> & { _owner?: string };
  const { input, fields, unknown } = toInput(mod, fieldsIn);
  if (unknown.length) return apiError(400, "unknown_fields", `Unknown field(s): ${unknown.join(", ")}`);
  if (owner !== undefined && (typeof owner !== "string" || !teamEmails(crm).includes(owner.toLowerCase()))) return apiError(422, "invalid", "_owner must be the email of someone on this CRM's team.");
  const { data, errors } = coerce(crm, mod, input, fields);
  if (Object.keys(errors).length) return NextResponse.json({ error: { code: "invalid", message: "Some fields are invalid.", fields: errors } }, { status: 422 });
  const res = await mutate((db) => {
    const r = db.records[crm.id]?.[mod.key]?.find((x) => x.id === rec.id);
    if (!r) return null;
    const before = { ...r.data };
    for (const f of fields) delete r.data[f.key];
    Object.assign(r.data, data);
    if (typeof owner === "string") r.owner = owner.toLowerCase();
    r.updatedAt = now();
    return { before, after: structuredClone(r) };
  });
  if (!res) return apiError(404, "not_found", "No record with that id.");
  await audit(crm.id, `api:${t.keyId}`, "record.updated", `${mod.key}/${rec.id}`, { fields: fields.map((f) => f.key) });
  await runChangeAutomations(crm, mod, res.before, res.after, "api");
  emitRecordEvent(crm, mod, "record.updated", res.after);
  return NextResponse.json({ data: recordJson(crm, res.after) });
}

/** DELETE /api/v1/records/:module/:id: also deletes its notes, tasks and files. */
export async function DELETE(req: Request, { params }: P) {
  const t = await target(req, params);
  if (t instanceof NextResponse) return t;
  const { crm, mod, rec } = t;
  const files = await mutate((db) => {
    const list = db.records[crm.id]?.[mod.key];
    if (list) db.records[crm.id][mod.key] = list.filter((r) => r.id !== rec.id);
    return dropRecordExtras(db, crm.id, new Set([rec.id]));
  });
  unlinkAll(files);
  await audit(crm.id, `api:${t.keyId}`, "record.deleted", `${mod.key}/${rec.id}`);
  emitRecordEvent(crm, mod, "record.deleted", rec);
  return NextResponse.json({ deleted: true, id: rec.id });
}
