"use server";
import { headers } from "next/headers";
import { audit } from "@/lib/audit";
import { clientIp } from "@/lib/auth";
import { id, mutate, now, read } from "@/lib/db";
import { coerce, countRecords, listRecords, recordTitle, tracksConsent } from "@/lib/crm";
import { findForm, formOpen } from "@/lib/forms";
import { nextAttempt } from "@/lib/jobs-core";
import { notify } from "@/lib/notify";
import { plan } from "@/lib/plans";
import { findDuplicate } from "@/lib/records-core";
import { runAutomations } from "@/lib/automations";
import { emitRecordEvent } from "@/lib/webhooks";
import type { Activity, CrmRecord } from "@/lib/types";

export type FormState = { ok?: string; error?: string; errors?: Record<string, string> } | undefined;

/** Public: someone fills in a CRM's web form. Creates a record (or adds a note to the matching one). */
export async function submitForm(formId: string, _: FormState, fd: FormData): Promise<FormState> {
  const found = findForm(formId);
  if (!found || !formOpen(found.crm, found.form)) return { error: "This form isn't accepting entries right now." };
  const { crm, form, mod, fields } = found;
  // Bots fill every field, including this hidden one.
  if (String(fd.get("$website") || "")) return { ok: form.successMessage };

  const ip = await clientIp().catch(() => "unknown");
  const key = `form:${form.id}|${ip}`;
  // Up to 10 entries per network every 15 minutes.
  const t = read().throttle?.[key];
  if (t && t.n >= 10 && t.until > Date.now()) return { error: "Too many entries from your network. Try again in 15 minutes." };
  await mutate((db) => { db.throttle ??= {}; db.throttle[key] = nextAttempt(db.throttle[key]); });

  const input: Record<string, string> = {};
  for (const f of fields) {
    const all = fd.getAll(f.key).filter((v): v is string => typeof v === "string");
    if (all.length) input[f.key] = all.join(";");
  }
  const { data, errors } = coerce(crm, mod, input, fields);
  if (Object.keys(errors).length) return { errors };
  if (countRecords(crm.id) >= plan(crm.plan).limits.records) return { error: "This form can't take more entries right now." };

  const ua = (await headers()).get("user-agent")?.slice(0, 120);
  const dup = findDuplicate(mod, listRecords(crm.id, mod.key), data);
  if (dup) {
    // Already known: keep their record and note what they sent this time.
    const lines = fields.filter((f) => input[f.key]).map((f) => `${f.label}: ${f.sensitive ? "(encrypted field)" : input[f.key]}`);
    const note: Activity = { id: id("act_"), module: mod.key, recordId: dup.record.id, kind: "note", body: `Sent the “${form.title}” form again.\n${lines.join("\n")}`.slice(0, 5000), by: "web form", at: now() };
    await mutate((db) => {
      void (db.activities[crm.id] ??= []).push(note);
      const f = db.crms.find((c) => c.id === crm.id)?.forms?.find((x) => x.id === form.id);
      if (f) f.submissions = (f.submissions ?? 0) + 1;
    });
    await notify(crm, form.owner, `${recordTitle(crm, mod, dup.record)} sent the “${form.title}” form again`, `/m/${mod.key}/${dup.record.id}`);
    return { ok: form.successMessage };
  }

  const rec: CrmRecord = {
    id: id("rec_"), data, createdAt: now(), updatedAt: now(), createdBy: "web form", owner: form.owner,
    ...(tracksConsent(crm, mod) && fd.get("$consent") === "on" && { consent: { at: now(), source: "Web form", by: "web form" } }),
  };
  // New records start in the first stage, like the New form in the CRM.
  const pipe = mod.fields.find((f) => f.key === mod.pipelineField);
  if (pipe?.options?.[0] && rec.data[pipe.key] == null) rec.data[pipe.key] = pipe.options[0];
  await mutate((db) => {
    db.records[crm.id] ??= {};
    (db.records[crm.id][mod.key] ??= []).unshift(rec);
    const f = db.crms.find((c) => c.id === crm.id)?.forms?.find((x) => x.id === form.id);
    if (f) f.submissions = (f.submissions ?? 0) + 1;
  });
  await audit(crm.id, "web form", "record.created", `${mod.key}/${rec.id}`, { form: form.title, ua });
  await notify(crm, form.owner, `New ${mod.singular.toLowerCase()} from the “${form.title}” form: ${recordTitle(crm, mod, rec)}`, `/m/${mod.key}/${rec.id}`);
  await runAutomations(crm, mod, { kind: "created" }, rec, form.owner);
  emitRecordEvent(crm, mod, "record.created", rec);
  return { ok: form.successMessage };
}
