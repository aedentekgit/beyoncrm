import { ArrowRight, Pause, Play, Trash2, Workflow } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { read } from "@/lib/db";
import { teamEmails } from "@/lib/crm";
import { DELAYS, MAX_RULES, conditionFields, ruleFields } from "@/lib/automations-core";
import { Badge, Empty } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { AutomationFields } from "@/components/automation-fields";
import { ago } from "@/components/crm-card";
import type { Automation, Module } from "@/lib/types";
import { createAutomation, deleteAutomation, toggleAutomation } from "./actions";

export const metadata = { title: "Automations" };

function describe(r: Automation, mod?: Module) {
  const label = (k: string) => mod?.fields.find((f) => f.key === k)?.label ?? k;
  const when = r.trigger.kind === "created"
    ? `${mod?.singular ?? "Record"} is created`
    : `${label(r.trigger.field)} changes${r.trigger.value ? ` to “${r.trigger.value}”` : ""}`;
  const a = r.action;
  const person = (v?: string) => (v === "__owner" ? "the record's owner" : v === "__actor" || !v ? "whoever made the change" : v);
  const then = a.kind === "task" ? `create task “${a.body}” for ${person(a.assignee)}`
    : a.kind === "notify" ? `notify ${person(a.to)}`
    : `set ${label(a.field)} to “${a.value || "(empty)"}”`;
  const cond = (r.conditions ?? []).map((c) => `${label(c.field)} ${c.op === "is" ? `is “${c.value}”` : c.op === "not" ? `isn't “${c.value}”` : c.op === "empty" ? "is empty" : "is filled in"}`).join(" and ");
  const delay = r.delayMinutes ? DELAYS.find(([m]) => m === r.delayMinutes)?.[1].toLowerCase() : undefined;
  return { when: cond ? `${when}, if ${cond}` : when, then: delay ? `${delay}, ${then}` : then };
}

export default async function Automations({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm } = await requireCrmOwner(id);
  const rules = read().automations?.[crm.id] ?? [];
  const modules = crm.schema.modules.map((m) => ({ key: m.key, name: m.name, singular: m.singular, fields: ruleFields(m.fields).map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options })),
    condFields: conditionFields(m.fields).map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options })) }));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
      <div className="space-y-6 min-w-0">
        <section className="card">
          <div className="px-6 py-4 border-b border-line flex items-center gap-2">
            <h2 className="font-semibold">Rules</h2>
            <span className="text-sm text-muted">{rules.length} of {MAX_RULES}</span>
          </div>
          {rules.length === 0 ? (
            <div className="p-6"><Empty icon={<Workflow className="size-5" />} title="No automations yet" body="Add a rule below to create tasks, notify teammates or update fields when records change." /></div>
          ) : (
            <ul className="divide-y divide-line">
              {rules.map((r) => {
                const mod = crm.schema.modules.find((m) => m.key === r.module);
                const d = describe(r, mod);
                return (
                  <li key={r.id} className="px-6 py-4 flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{r.name}</span>
                        <Badge tone={r.enabled ? "mint" : "neutral"}>{r.enabled ? "On" : "Paused"}</Badge>
                        <Badge tone="neutral">{mod?.name ?? r.module}</Badge>
                      </div>
                      <p className="text-sm text-ink-2 mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-muted">When</span> {d.when} <ArrowRight className="size-3.5 text-faint" /> {d.then}
                      </p>
                      <p className="text-[12.5px] text-faint mt-1">{r.runs ? `Ran ${r.runs} ${r.runs === 1 ? "time" : "times"}, last ${ago(r.lastRunAt!)}` : "Hasn't run yet"}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <form action={toggleAutomation.bind(null, crm.id, r.id)}><Submit variant="ghost">{r.enabled ? <><Pause className="size-3.5" /> Pause</> : <><Play className="size-3.5" /> Turn on</>}</Submit></form>
                      <form action={deleteAutomation.bind(null, crm.id, r.id)}><Submit variant="ghost" confirm={{ title: `Delete “${r.name}”?`, body: "The rule stops running. Tasks and changes it already made stay.", confirmLabel: "Delete" }}><Trash2 className="size-3.5" /> Delete</Submit></form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {rules.length < MAX_RULES && modules.length > 0 && (
          <section className="card p-6">
            <h2 className="font-semibold">New automation</h2>
            <p className="text-sm text-muted mt-1 mb-5">Runs when your team adds or edits records in the live CRM.</p>
            <ActionForm action={createAutomation} hidden={{ crmId: crm.id }} submit="Add automation">
              <AutomationFields modules={modules} team={teamEmails(crm)} delays={DELAYS} />
            </ActionForm>
          </section>
        )}
      </div>

      <aside className="card p-5 text-sm text-ink-2 space-y-3">
        <div className="font-semibold text-ink flex items-center gap-2"><Workflow className="size-4 text-brand" /> How it works</div>
        <p>Each rule watches one module. When a record is created, or a field you pick changes, the rule runs once.</p>
        <p>Stage moves on the board count as field changes, so “Stage changes to Won” works from the kanban too.</p>
        <p>Rules never trigger each other, so they can't loop. Every run is written to the audit log.</p>
        <p className="text-muted">Tasks with a due date also send their assignee a reminder when they fall due.</p>
      </aside>
    </div>
  );
}
