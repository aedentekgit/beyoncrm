"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { id, mutate, now, read } from "@/lib/db";
import { CONSENT_SOURCES, canSee, coerce, countRecords, listRecords, moduleOf, recordTitle, teamEmails, tracksConsent, visibleFields } from "@/lib/crm";
import { findDuplicate, ownerOf } from "@/lib/records-core";
import { notify } from "@/lib/notify";
import { emitRecordEvent } from "@/lib/webhooks";
import { normDate, normHeader, parseCsv } from "@/lib/csv";
import { plan } from "@/lib/plans";
import { dropRecordExtras, unlinkAll } from "@/lib/records";
import { canEdit, runtimeAccess } from "@/lib/runtime";
import { runAutomations, runChangeAutomations } from "@/lib/automations";
import type { CrmRecord, Field } from "@/lib/types";

export type RecState = { error?: string; ok?: string; errors?: Record<string, string>; duplicate?: { title: string; href: string } } | undefined;
export type ActState = { error?: string; ok?: string } | undefined;

/** Any signed-in team member of this CRM. */
async function member(slug: string, moduleKey: string) {
  const a = await runtimeAccess(slug);
  if (!a.ok) throw new Error("Not allowed");
  const mod = moduleOf(a.crm, moduleKey);
  if (!mod) throw new Error("Unknown module");
  return { ...a, mod };
}

/** Owners, admins and editors: anyone who may change records. */
async function guard(slug: string, moduleKey: string) {
  const a = await member(slug, moduleKey);
  if (!canEdit(a.role)) throw new Error("Your role is read-only");
  return a;
}

/** Form values by field key. A key sent more than once (multiple-choice checkboxes) is joined with ";". */
function formFields(fd: FormData) {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$") || typeof v !== "string") continue;
    out[k] = k in out ? `${out[k]};${v}` : v;
  }
  return out;
}
const refresh = () => revalidatePath("/s/[slug]", "layout");

/** The consent part of a record form ($consent, $consentSource). Keeps the original date while consent stays given. */
function consentFrom(fd: FormData, prev: CrmRecord["consent"], by: string): CrmRecord["consent"] {
  if (fd.get("$consent") !== "on") return undefined;
  const raw = String(fd.get("$consentSource") || "");
  const source = CONSENT_SOURCES.includes(raw) ? raw : "Other";
  return prev ? { ...prev, source } : { at: now(), source, by };
}

// ---- Single records -----------------------------------------------------------------

export async function createRecord(slug: string, moduleKey: string, _: RecState, fd: FormData): Promise<RecState> {
  const { crm, user, mod, base, role } = await guard(slug, moduleKey);
  if (countRecords(crm.id) >= plan(crm.plan).limits.records) return { error: `Record limit reached for the ${plan(crm.plan).name} plan.` };
  // Only fields this role can see are read, validated or required.
  const { data, errors } = coerce(crm, mod, formFields(fd), visibleFields(mod, role));
  if (Object.keys(errors).length) return { errors };
  // Same email or phone as an existing record: ask before creating a second one.
  const dup = fd.get("$allowDuplicate") === "on" ? undefined : findDuplicate(mod, listRecords(crm.id, mod.key), data);
  if (dup) return { error: `A ${mod.singular.toLowerCase()} with this ${dup.field.label.toLowerCase()} already exists.`, duplicate: { title: recordTitle(crm, mod, dup.record), href: `${base}/m/${mod.key}/${dup.record.id}` } };
  const rid = id("rec_");
  const consent = tracksConsent(crm, mod) ? consentFrom(fd, undefined, user.email) : undefined;
  const rec: CrmRecord = { id: rid, data, createdAt: now(), updatedAt: now(), createdBy: user.email, owner: user.email.toLowerCase(), ...(consent && { consent }) };
  await mutate((db) => {
    db.records[crm.id] ??= {};
    (db.records[crm.id][mod.key] ??= []).unshift(rec);
  });
  if (crm.security.auditLog) await audit(crm.id, user.email, "record.created", `${mod.key}/${rid}`);
  await runAutomations(crm, mod, { kind: "created" }, rec, user.email);
  emitRecordEvent(crm, mod, "record.created", rec);
  refresh();
  // Added from a related list: go back to the record it was added from (only paths inside this CRM).
  const back = String(fd.get("$back") || "");
  redirect(/^\/m\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(back) ? `${base}${back}` : `${base}/m/${mod.key}`);
}

export async function updateRecord(slug: string, moduleKey: string, rid: string, _: RecState, fd: FormData): Promise<RecState> {
  const { crm, user, mod, role } = await guard(slug, moduleKey);
  const fields = visibleFields(mod, role);
  const { data, errors } = coerce(crm, mod, formFields(fd), fields);
  if (Object.keys(errors).length) return { errors };
  const consent = tracksConsent(crm, mod);
  const found = await mutate((db) => {
    const r = db.records[crm.id]?.[mod.key]?.find((x) => x.id === rid);
    if (!r) return null;
    const before = { ...r.data };
    // Replace the fields this person can see (so clearing one works) and keep the hidden ones untouched.
    const next = { ...r.data };
    for (const f of fields) delete next[f.key];
    Object.assign(next, data);
    r.data = next;
    if (consent) {
      const c = consentFrom(fd, r.consent, user.email);
      if (c) r.consent = c; else delete r.consent;
    }
    r.updatedAt = now();
    return { before, after: structuredClone(r) };
  });
  if (!found) return { error: "This record was deleted by someone else." };
  if (crm.security.auditLog) await audit(crm.id, user.email, "record.updated", `${mod.key}/${rid}`, { fields: fields.map((f) => f.key) });
  await runChangeAutomations(crm, mod, found.before, found.after, user.email);
  emitRecordEvent(crm, mod, "record.updated", found.after);
  refresh();
  return { ok: "Saved" };
}

/** Hands a record to another teammate. */
export async function setOwner(slug: string, moduleKey: string, rid: string, fd: FormData): Promise<void> {
  const { crm, user, mod } = await guard(slug, moduleKey);
  const to = String(fd.get("owner") || "").toLowerCase();
  if (!teamEmails(crm).includes(to)) return;
  const after = await mutate((db) => {
    const r = db.records[crm.id]?.[mod.key]?.find((x) => x.id === rid);
    if (!r || ownerOf(r) === to) return null;
    r.owner = to;
    r.updatedAt = now();
    return structuredClone(r);
  });
  if (!after) return;
  await audit(crm.id, user.email, "record.owner_changed", `${mod.key}/${rid}`, { owner: to });
  emitRecordEvent(crm, mod, "record.updated", after);
  if (to !== user.email.toLowerCase()) await notify(crm, to, `${user.name} made you the owner of ${recordTitle(crm, mod, after)}`, `/m/${mod.key}/${rid}`);
  refresh();
}

export async function deleteRecord(slug: string, moduleKey: string, rid: string) {
  const { crm, user, mod, base } = await guard(slug, moduleKey);
  const files = await mutate((db) => {
    const list = db.records[crm.id]?.[mod.key];
    if (list) db.records[crm.id][mod.key] = list.filter((r) => r.id !== rid);
    return dropRecordExtras(db, crm.id, new Set([rid]));
  });
  unlinkAll(files);
  await audit(crm.id, user.email, "record.deleted", `${mod.key}/${rid}`);
  emitRecordEvent(crm, mod, "record.deleted", { id: rid, data: {}, createdAt: "", updatedAt: "", createdBy: "" });
  refresh();
  redirect(`${base}/m/${mod.key}`);
}

export async function moveStage(slug: string, moduleKey: string, rid: string, stage: string) {
  const { crm, user, mod, role } = await guard(slug, moduleKey);
  const field = mod.fields.find((f) => f.key === mod.pipelineField);
  if (!field || !canSee(field, role) || !field.options?.includes(stage)) return;
  const moved = await mutate((db) => {
    const r = db.records[crm.id]?.[mod.key]?.find((x) => x.id === rid);
    if (!r) return null;
    const before = { ...r.data };
    r.data[field.key] = stage;
    r.updatedAt = now();
    return { before, after: structuredClone(r) };
  });
  await audit(crm.id, user.email, "record.stage_changed", `${mod.key}/${rid}`, { stage });
  if (moved) {
    await runChangeAutomations(crm, mod, moved.before, moved.after, user.email);
    emitRecordEvent(crm, mod, "record.updated", moved.after);
  }
  refresh();
}

// ---- Bulk actions --------------------------------------------------------------------

const MAX_BULK = 500;

export async function bulkDelete(slug: string, moduleKey: string, ids: string[]): Promise<ActState> {
  const { crm, user, mod } = await guard(slug, moduleKey);
  const want = new Set(ids.slice(0, MAX_BULK));
  if (!want.size) return { error: "Select at least one record." };
  let removed = 0;
  let goneIds: string[] = [];
  const files = await mutate((db) => {
    const list = db.records[crm.id]?.[mod.key] ?? [];
    const gone = new Set(list.filter((r) => want.has(r.id)).map((r) => r.id));
    removed = gone.size;
    goneIds = [...gone];
    if (db.records[crm.id]) db.records[crm.id][mod.key] = list.filter((r) => !gone.has(r.id));
    return dropRecordExtras(db, crm.id, gone);
  });
  unlinkAll(files);
  await audit(crm.id, user.email, "record.bulk_deleted", mod.key, { count: removed });
  for (const gid of goneIds) emitRecordEvent(crm, mod, "record.deleted", { id: gid, data: {}, createdAt: "", updatedAt: "", createdBy: "" });
  refresh();
  return { ok: `Deleted ${removed} ${removed === 1 ? mod.singular.toLowerCase() : mod.name.toLowerCase()}.` };
}

/** Sets one choice or yes/no field on many records. */
export async function bulkSetField(slug: string, moduleKey: string, ids: string[], fieldKey: string, value: string): Promise<ActState> {
  const { crm, user, mod, role } = await guard(slug, moduleKey);
  const f = mod.fields.find((x) => x.key === fieldKey);
  if (!f || !canSee(f, role) || (f.type !== "select" && f.type !== "checkbox")) return { error: "That field can't be changed in bulk." };
  if (f.type === "select" && value !== "" && !f.options?.includes(value)) return { error: `Pick one of the ${f.label} options.` };
  if (f.required && value === "") return { error: `${f.label} is required.` };
  const want = new Set(ids.slice(0, MAX_BULK));
  let changed = 0;
  const changes: { before: Record<string, unknown>; after: CrmRecord }[] = [];
  await mutate((db) => {
    for (const r of db.records[crm.id]?.[mod.key] ?? []) {
      if (!want.has(r.id)) continue;
      const before = { ...r.data };
      if (f.type === "checkbox") r.data[f.key] = value === "yes";
      else if (value === "") delete r.data[f.key];
      else r.data[f.key] = value;
      r.updatedAt = now();
      changed++;
      changes.push({ before, after: structuredClone(r) });
    }
  });
  for (const c of changes) {
    await runChangeAutomations(crm, mod, c.before, c.after, user.email);
    emitRecordEvent(crm, mod, "record.updated", c.after);
  }
  await audit(crm.id, user.email, "record.bulk_updated", mod.key, { count: changed, field: f.key, value });
  refresh();
  return { ok: `Updated ${f.label} on ${changed} record${changed === 1 ? "" : "s"}.` };
}

// ---- CSV import ------------------------------------------------------------------------

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 5000;
const TRUE = /^(yes|y|true|1|x|✓|✔|on|ja|si|sí|oui|haan|हाँ)$/i;

export async function importCsv(slug: string, moduleKey: string, _: ActState, fd: FormData): Promise<ActState> {
  const { crm, user, mod, role } = await guard(slug, moduleKey);
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a .csv file to import." };
  if (file.size > MAX_IMPORT_BYTES) return { error: "The file is larger than 5 MB. Split it into smaller files." };
  const rows = parseCsv(await file.text());
  if (rows.length < 2) return { error: "The file needs a header row and at least one row of data." };
  if (rows.length - 1 > MAX_IMPORT_ROWS) return { error: `Up to ${MAX_IMPORT_ROWS.toLocaleString()} rows per import. This file has ${(rows.length - 1).toLocaleString()}.` };

  const fields = visibleFields(mod, role);
  const header = rows[0];
  const used = new Set<string>();
  const columns: (Field | undefined)[] = header.map((h) => {
    const n = normHeader(h);
    const f = n ? fields.find((x) => normHeader(x.label) === n) ?? fields.find((x) => normHeader(x.key) === n) : undefined;
    if (!f || used.has(f.key)) return undefined;
    used.add(f.key);
    return f;
  });
  if (!columns.some(Boolean)) return { error: `None of the column headers match a field. Use: ${fields.map((f) => f.label).join(", ")}.` };
  const ignored = header.filter((h, i) => !columns[i] && h.trim());

  const room = plan(crm.plan).limits.records - countRecords(crm.id);
  if (room <= 0) return { error: `Record limit reached for the ${plan(crm.plan).name} plan.` };

  // Link-to-record columns can hold the linked record's title or its id.
  const lookups = new Map<string, Map<string, string>>();
  for (const f of fields) {
    if (f.type !== "relation" || !f.relation) continue;
    const tm = moduleOf(crm, f.relation);
    const m = new Map<string, string>();
    if (tm) for (const r of listRecords(crm.id, tm.key)) { m.set(r.id.toLowerCase(), r.id); m.set(recordTitle(crm, tm, r).toLowerCase(), r.id); }
    lookups.set(f.key, m);
  }
  const pipe = mod.fields.find((f) => f.key === mod.pipelineField);

  const created: CrmRecord[] = [];
  const problems: string[] = [];
  let overLimit = 0;
  let dupes = 0;
  const skipDupes = fd.get("skipDuplicates") === "on";
  const existing = listRecords(crm.id, mod.key);
  rows.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const input: Record<string, string> = {};
    const errs: string[] = [];
    columns.forEach((f, ci) => {
      if (!f) return;
      const raw = (cells[ci] ?? "").trim();
      if (!raw) return;
      let v: string | null = raw;
      if (f.type === "select") {
        v = f.options?.find((o) => o.toLowerCase() === raw.toLowerCase()) ?? null;
        if (!v) errs.push(`${f.label} "${raw}" isn't one of the options`);
      } else if (f.type === "checkbox") v = TRUE.test(raw) ? "on" : "";
      else if (f.type === "relation") {
        v = lookups.get(f.key)?.get(raw.toLowerCase()) ?? null;
        if (!v) errs.push(`${f.label} "${raw}" wasn't found`);
      } else if (f.type === "date") {
        v = normDate(raw);
        if (!v) errs.push(`${f.label} "${raw}" isn't a date (use YYYY-MM-DD or DD/MM/YYYY)`);
      } else if (f.type === "number" || f.type === "currency") v = raw.replace(/[₹$€£\s,]/g, "");
      else if (f.type === "rating") v = String(raw.match(/★/g)?.length || raw);
      if (v !== null) input[f.key] = v;
    });
    // Like the New form: records without a stage start in the first stage.
    if (pipe && canSee(pipe, role) && !input[pipe.key] && pipe.options?.[0]) input[pipe.key] = pipe.options[0];
    const { data, errors } = coerce(crm, mod, input, fields);
    const all = [...errs, ...Object.values(errors)];
    if (all.length) return void problems.push(`Row ${line}: ${all.join("; ")}`);
    // Rows that repeat an email or phone already in the CRM (or earlier in the file) are skipped.
    if (skipDupes && (findDuplicate(mod, existing, data) || findDuplicate(mod, created, data))) return void dupes++;
    if (created.length >= room) return void overLimit++;
    created.push({ id: id("rec_"), data, createdAt: now(), updatedAt: now(), createdBy: user.email, owner: user.email.toLowerCase() });
  });

  if (created.length) {
    await mutate((db) => {
      db.records[crm.id] ??= {};
      // Keep the file's order, above the existing records.
      db.records[crm.id][mod.key] = [...created, ...(db.records[crm.id][mod.key] ?? [])];
    });
    await audit(crm.id, user.email, "record.imported", mod.key, { count: created.length, skipped: problems.length + overLimit + dupes, file: file.name.slice(0, 120) });
    for (const r of created) {
      await runAutomations(crm, mod, { kind: "created" }, r, user.email);
      emitRecordEvent(crm, mod, "record.created", r);
    }
    refresh();
  }

  const lines = [
    created.length ? `Imported ${created.length} ${created.length === 1 ? mod.singular.toLowerCase() : mod.name.toLowerCase()}.` : "Nothing was imported.",
    problems.length ? `${problems.length} row${problems.length === 1 ? "" : "s"} skipped:` : "",
    ...problems.slice(0, 8).map((p) => `• ${p}`),
    problems.length > 8 ? `• …and ${problems.length - 8} more` : "",
    dupes ? `${dupes} duplicate${dupes === 1 ? "" : "s"} skipped (same email or phone as an existing record).` : "",
    overLimit ? `${overLimit} row${overLimit === 1 ? "" : "s"} not imported: the ${plan(crm.plan).name} plan's record limit was reached.` : "",
    ignored.length ? `Ignored columns: ${ignored.join(", ")}.` : "",
  ].filter(Boolean).join("\n");
  return created.length ? { ok: lines } : { error: lines };
}

// ---- Saved views -------------------------------------------------------------------------

export async function saveView(slug: string, moduleKey: string, _: ActState, fd: FormData): Promise<ActState> {
  const { crm, user, mod, role } = await member(slug, moduleKey);
  const name = String(fd.get("name") || "").trim().slice(0, 40);
  const query = String(fd.get("query") || "").slice(0, 2000);
  const shared = fd.get("shared") === "on" && (role === "owner" || role === "admin");
  if (!name) return { error: "Give the view a name." };
  const mine = read().views.filter((v) => v.crmId === crm.id && v.module === mod.key && v.by === user.email);
  if (mine.length >= 20) return { error: "You have 20 views here. Delete one first." };
  const vid = id("view_");
  await mutate((db) => void db.views.push({ id: vid, crmId: crm.id, module: mod.key, name, query, by: user.email, shared, createdAt: now() }));
  refresh();
  return { ok: shared ? `Saved “${name}” for the whole team.` : `Saved “${name}”.` };
}

export async function deleteView(slug: string, moduleKey: string, viewId: string): Promise<void> {
  const { crm, user, role } = await member(slug, moduleKey);
  await mutate((db) => {
    db.views = db.views.filter((v) => !(v.id === viewId && v.crmId === crm.id && (v.by === user.email || (v.shared && (role === "owner" || role === "admin")))));
  });
  refresh();
}
