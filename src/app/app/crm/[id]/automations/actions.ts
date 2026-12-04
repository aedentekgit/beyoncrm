"use server";
import { revalidatePath } from "next/cache";
import { requireCrmOwner } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { id, mutate, now, read } from "@/lib/db";
import { teamEmails } from "@/lib/crm";
import { DELAYS, MAX_RULES, conditionFields, ruleFields } from "@/lib/automations-core";
import type { Automation, AutomationCondition } from "@/lib/types";

type S = { error?: string; ok?: string } | undefined;
const page = (crmId: string) => revalidatePath(`/app/crm/${crmId}/automations`);

export async function createAutomation(_: S, fd: FormData): Promise<S> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const mod = crm.schema.modules.find((m) => m.key === get("module"));
  if (!mod) return { error: "Pick a module." };
  if ((read().automations?.[crm.id]?.length ?? 0) >= MAX_RULES) return { error: `A CRM can have up to ${MAX_RULES} automations.` };
  const fields = ruleFields(mod.fields);
  const team = teamEmails(crm);

  let trigger: Automation["trigger"];
  if (get("trigger") === "created") trigger = { kind: "created" };
  else {
    const f = fields.find((x) => x.key === get("triggerField"));
    if (!f) return { error: "Pick the field to watch." };
    const value = get("triggerValue");
    if (value && f.type === "select" && !f.options?.includes(value)) return { error: `Pick one of the ${f.label} options.` };
    trigger = { kind: "field", field: f.key, value: value || undefined };
  }

  let action: Automation["action"];
  const kind = get("action");
  if (kind === "task") {
    const body = get("taskBody");
    if (!body) return { error: "Describe the task to create." };
    const assignee = get("taskAssignee").toLowerCase();
    if (assignee && assignee !== "__owner" && !team.includes(assignee)) return { error: "Assign the task to someone on the team." };
    const due = get("taskDue");
    action = { kind: "task", body: body.slice(0, 500), assignee: assignee || undefined, dueInDays: due === "" ? undefined : Math.min(365, Math.max(0, Number(due) || 0)) };
  } else if (kind === "notify") {
    const to = get("notifyTo").toLowerCase();
    if (to !== "__actor" && to !== "__owner" && !team.includes(to)) return { error: "Pick who to notify." };
    action = { kind: "notify", to, text: get("notifyText").slice(0, 300) };
  } else if (kind === "set") {
    const f = fields.find((x) => x.key === get("setField"));
    if (!f) return { error: "Pick the field to set." };
    const value = get("setValue");
    if (f.type === "select" && value && !f.options?.includes(value)) return { error: `Pick one of the ${f.label} options.` };
    if (trigger.kind === "field" && trigger.field === f.key) return { error: "A rule can't set the same field it watches." };
    action = { kind: "set", field: f.key, value };
  } else return { error: "Pick what should happen." };

  let conditions: AutomationCondition[] | undefined;
  const cf = conditionFields(mod.fields).find((x) => x.key === get("condField"));
  if (cf) {
    const op = get("condOp") as AutomationCondition["op"];
    if (!["is", "not", "empty", "filled"].includes(op)) return { error: "Pick how the condition compares." };
    const value = get("condValue");
    if ((op === "is" || op === "not") && !value) return { error: `Pick the ${cf.label} value for the condition.` };
    conditions = [{ field: cf.key, op, value: op === "is" || op === "not" ? value : undefined }];
  }
  const delay = Number(get("delay")) || 0;
  const delayMinutes = DELAYS.some(([m]) => m === delay) && delay > 0 ? delay : undefined;

  const name = get("name").slice(0, 80) || `${mod.singular}: ${trigger.kind === "created" ? "created" : "field changed"}`;
  const rule: Automation = { id: id("aut_"), name, module: mod.key, enabled: true, trigger, action, conditions, delayMinutes, createdBy: user.email, createdAt: now() };
  await mutate((db) => void ((db.automations ??= {})[crm.id] ??= []).push(rule));
  await audit(crm.id, user.email, "automation.created", rule.id, { name });
  page(crm.id);
  return { ok: "Automation added" };
}

export async function toggleAutomation(crmId: string, ruleId: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  let on: boolean | undefined;
  await mutate((db) => {
    const r = db.automations?.[crm.id]?.find((x) => x.id === ruleId);
    if (r) on = r.enabled = !r.enabled;
  });
  if (on !== undefined) await audit(crm.id, user.email, on ? "automation.enabled" : "automation.paused", ruleId);
  page(crm.id);
}

export async function deleteAutomation(crmId: string, ruleId: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  await mutate((db) => {
    if (db.automations?.[crm.id]) db.automations[crm.id] = db.automations[crm.id].filter((x) => x.id !== ruleId);
  });
  await audit(crm.id, user.email, "automation.deleted", ruleId);
  page(crm.id);
}
