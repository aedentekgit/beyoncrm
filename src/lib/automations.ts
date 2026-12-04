import "server-only";
import { id, mutate, now, read } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { crmLocale, liveSchema, recordTitle, teamEmails } from "./crm";
import { todayIn } from "./format";
import { ownerOf } from "./records-core";
import { addDays, conditionsMet, fillTemplate, matchingRules, type AutomationEvent } from "./automations-core";
import type { Activity, Automation, Crm, CrmRecord, Module } from "./types";

/**
 * Runs a CRM's automation rules after a record changes in the hosted CRM.
 * Actions never re-trigger rules (a "set field" action doesn't start another run), so rules can't loop.
 * Rules with a delay are queued and run by the background jobs (lib/jobs.ts), which check the
 * conditions again first. A failing rule is logged and skipped; it never blocks the change itself.
 */
export async function runAutomations(crm: Crm, mod: Module, _e: { kind: "created" }, rec: CrmRecord, actor: string) {
  await run(crm, mod, { kind: "created", data: rec.data }, rec, actor);
}

export async function runChangeAutomations(crm: Crm, mod: Module, before: Record<string, unknown>, after: CrmRecord, actor: string) {
  await run(crm, mod, { kind: "changed", before, after: after.data }, after, actor);
}

async function run(crm: Crm, mod: Module, e: AutomationEvent, rec: CrmRecord, actor: string) {
  const rules = matchingRules(read().automations?.[crm.id] ?? [], mod.key, e);
  for (const r of rules) {
    if (r.delayMinutes && r.delayMinutes > 0) {
      const runAt = new Date(Date.now() + r.delayMinutes * 60_000).toISOString();
      await mutate((db) => void (db.queue ??= []).push({ id: id("q_"), crmId: crm.id, ruleId: r.id, module: mod.key, recordId: rec.id, actor, runAt }));
    } else await execute(crm, mod, r, rec, actor);
  }
}

/** Runs queued (delayed) rules that are due. Called every minute by the background jobs. */
export async function runQueue() {
  const nowIso = now();
  const due = (read().queue ?? []).filter((q) => q.runAt <= nowIso);
  if (!due.length) return;
  const ids = new Set(due.map((q) => q.id));
  await mutate((db) => void (db.queue = (db.queue ?? []).filter((q) => !ids.has(q.id))));
  const db = read();
  for (const q of due) {
    const crm = db.crms.find((c) => c.id === q.crmId);
    const rule = db.automations?.[q.crmId]?.find((r) => r.id === q.ruleId);
    const mod = crm && liveSchema(crm).modules.find((m) => m.key === q.module);
    const rec = mod && db.records[q.crmId]?.[mod.key]?.find((r) => r.id === q.recordId);
    // The rule was paused or deleted, or the record is gone or no longer qualifies.
    if (!crm || !rule?.enabled || !mod || !rec || crm.suspended || !conditionsMet(rule, rec.data)) continue;
    await execute(crm, mod, rule, rec, q.actor);
  }
}

async function execute(crm: Crm, mod: Module, r: Automation, rec: CrmRecord, actor: string) {
  const title = recordTitle(crm, mod, rec);
  const vars = { title, module: mod.singular, by: actor };
  const path = `/m/${mod.key}/${rec.id}`;
  const team = teamEmails(crm);
  const who = (v: string | undefined) => (v === "__owner" ? ownerOf(rec) : v === "__actor" || !v ? actor.toLowerCase() : v);
  try {
    const a = r.action;
    if (a.kind === "task") {
      const pick = who(a.assignee);
      const assignee = team.includes(pick) ? pick : actor.toLowerCase();
      const body = fillTemplate(a.body, vars).slice(0, 500);
      const due = a.dueInDays != null && a.dueInDays >= 0 ? addDays(todayIn(crmLocale(crm).timeZone), a.dueInDays) : undefined;
      const task: Activity = { id: id("act_"), module: mod.key, recordId: rec.id, kind: "task", body, due, assignee, done: false, by: `automation:${r.name}`, at: now() };
      await mutate((db) => void (db.activities[crm.id] ??= []).push(task));
      if (assignee !== actor.toLowerCase()) await notify(crm, assignee, `New task from “${r.name}” on ${title}: ${body}`, path);
    } else if (a.kind === "notify") {
      const to = who(a.to);
      if (team.includes(to)) await notify(crm, to, fillTemplate(a.text, vars).slice(0, 300) || `${r.name}: ${title}`, path);
    } else if (a.kind === "set") {
      const f = mod.fields.find((x) => x.key === a.field && !x.sensitive);
      if (f) await mutate((db) => {
        const x = db.records[crm.id]?.[mod.key]?.find((y) => y.id === rec.id);
        if (!x) return;
        if (f.type === "checkbox") x.data[f.key] = a.value === "yes";
        else if (f.type === "number" || f.type === "currency" || f.type === "rating") x.data[f.key] = Number(a.value);
        else if (a.value === "") delete x.data[f.key];
        else x.data[f.key] = a.value;
        x.updatedAt = now();
      });
    }
    await mutate((db) => {
      const x = db.automations?.[crm.id]?.find((y) => y.id === r.id);
      if (x) { x.runs = (x.runs ?? 0) + 1; x.lastRunAt = now(); }
    });
    if (crm.security.auditLog) await audit(crm.id, "automation", "automation.ran", `${mod.key}/${rec.id}`, { rule: r.name, action: a.kind });
  } catch (err) {
    console.error("[automation]", r.id, err);
  }
}
