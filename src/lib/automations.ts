import "server-only";
import { id, mutate, now, read } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { crmLocale, recordTitle, teamEmails } from "./crm";
import { todayIn } from "./format";
import { addDays, fillTemplate, matchingRules, type AutomationEvent } from "./automations-core";
import type { Activity, Crm, CrmRecord, Module } from "./types";

/**
 * Runs a CRM's automation rules after a record changes in the hosted CRM.
 * Actions never re-trigger rules (a "set field" action doesn't start another run), so rules can't loop.
 * A failing rule is logged and skipped; it never blocks the change that triggered it.
 */
export async function runAutomations(crm: Crm, mod: Module, e: { kind: "created" }, rec: CrmRecord, actor: string) {
  await run(crm, mod, { kind: "created", data: rec.data }, rec, actor);
}

export async function runChangeAutomations(crm: Crm, mod: Module, before: Record<string, unknown>, after: CrmRecord, actor: string) {
  await run(crm, mod, { kind: "changed", before, after: after.data }, after, actor);
}

async function run(crm: Crm, mod: Module, e: AutomationEvent, rec: CrmRecord, actor: string) {
  const rules = matchingRules(read().automations?.[crm.id] ?? [], mod.key, e);
  if (!rules.length) return;
  const title = recordTitle(crm, mod, rec);
  const vars = { title, module: mod.singular, by: actor };
  const path = `/m/${mod.key}/${rec.id}`;
  const team = teamEmails(crm);
  for (const r of rules) {
    try {
      const a = r.action;
      if (a.kind === "task") {
        const assignee = a.assignee && team.includes(a.assignee) ? a.assignee : actor.toLowerCase();
        const body = fillTemplate(a.body, vars).slice(0, 500);
        const due = a.dueInDays != null && a.dueInDays >= 0 ? addDays(todayIn(crmLocale(crm).timeZone), a.dueInDays) : undefined;
        const task: Activity = { id: id("act_"), module: mod.key, recordId: rec.id, kind: "task", body, due, assignee, done: false, by: `automation:${r.name}`, at: now() };
        await mutate((db) => void (db.activities[crm.id] ??= []).push(task));
        if (assignee !== actor.toLowerCase()) await notify(crm, assignee, `New task from “${r.name}” on ${title}: ${body}`, path);
      } else if (a.kind === "notify") {
        const to = a.to === "__actor" ? actor.toLowerCase() : a.to;
        if (team.includes(to)) await notify(crm, to, fillTemplate(a.text, vars).slice(0, 300) || `${r.name}: ${title}`, path);
      } else if (a.kind === "set") {
        const f = mod.fields.find((x) => x.key === a.field && !x.sensitive);
        if (f) await mutate((db) => {
          const x = db.records[crm.id]?.[mod.key]?.find((y) => y.id === rec.id);
          if (!x) return;
          if (f.type === "checkbox") x.data[f.key] = a.value === "yes";
          else if (f.type === "number" || f.type === "currency") x.data[f.key] = Number(a.value);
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
}
