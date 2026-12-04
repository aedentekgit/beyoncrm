"use client";
import { useState } from "react";

type F = { key: string; label: string; type: string; options?: string[] };
type M = { key: string; name: string; singular: string; fields: F[]; condFields: F[] };

function ValueInput({ field, name, any }: { field?: F; name: string; any?: string }) {
  if (!field) return <input name={name} className="field" disabled placeholder="Pick a field first" />;
  if (field.type === "select") return (
    <select key={field.key} name={name} className="field" defaultValue="">
      {any !== undefined && <option value="">{any}</option>}
      {any === undefined && <option value="">(empty)</option>}
      {field.options?.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  if (field.type === "checkbox") return (
    <select key={field.key} name={name} className="field" defaultValue={any !== undefined ? "" : "yes"}>
      {any !== undefined && <option value="">{any}</option>}
      <option value="yes">Yes</option><option value="no">No</option>
    </select>
  );
  return <input key={field.key} name={name} className="field" placeholder={any ?? "Value"}
    type={field.type === "date" ? "date" : field.type === "number" || field.type === "currency" ? "number" : "text"} />;
}

/** The trigger and action pickers of the "New automation" form. Field lists follow the chosen module. */
export function AutomationFields({ modules, team, delays }: { modules: M[]; team: string[]; delays: [number, string][] }) {
  const [mk, setMk] = useState(modules[0]?.key ?? "");
  const [trigger, setTrigger] = useState("created");
  const [tf, setTf] = useState("");
  const [action, setAction] = useState("task");
  const [sf, setSf] = useState("");
  const [cf, setCf] = useState("");
  const [op, setOp] = useState("is");
  const mod = modules.find((m) => m.key === mk);
  const fields = mod?.fields ?? [];
  const tField = fields.find((f) => f.key === tf);
  const sField = fields.find((f) => f.key === sf);
  const cField = mod?.condFields.find((f) => f.key === cf);
  const step = "text-[11px] font-semibold uppercase tracking-[0.08em] text-faint mb-2";

  return (
    <div className="space-y-5 @container">
      <div className="grid @md:grid-cols-2 gap-4">
        <label className="block"><span className="label">Name</span><input name="name" maxLength={80} className="field" placeholder="e.g. Follow up new leads" /></label>
        <label className="block"><span className="label">Module</span>
          <select name="module" className="field" value={mk} onChange={(e) => { setMk(e.target.value); setTf(""); setSf(""); setCf(""); }}>
            {modules.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
          </select>
        </label>
      </div>

      <div className="rounded-xl border border-line p-4">
        <div className={step}>When</div>
        <div className="grid @xl:grid-cols-3 gap-3">
          <select name="trigger" className="field" value={trigger} onChange={(e) => setTrigger(e.target.value)} aria-label="Trigger">
            <option value="created">A {mod?.singular.toLowerCase() ?? "record"} is created</option>
            <option value="field">A field changes</option>
          </select>
          {trigger === "field" && <>
            <select name="triggerField" className="field" value={tf} onChange={(e) => setTf(e.target.value)} aria-label="Field to watch">
              <option value="">Pick a field…</option>
              {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
            <ValueInput field={tField} name="triggerValue" any="To any value" />
          </>}
        </div>
      </div>

      <div className="rounded-xl border border-line p-4">
        <div className={step}>Only if <span className="normal-case tracking-normal font-normal">(optional)</span></div>
        <div className="grid @xl:grid-cols-3 gap-3">
          <select name="condField" className="field" value={cf} onChange={(e) => setCf(e.target.value)} aria-label="Condition field">
            <option value="">Always</option>
            {mod?.condFields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
          {cField && <>
            <select name="condOp" className="field" value={op} onChange={(e) => setOp(e.target.value)} aria-label="Comparison">
              <option value="is">{cField.type === "multiselect" ? "includes" : "is"}</option>
              <option value="not">{cField.type === "multiselect" ? "doesn't include" : "is not"}</option>
              <option value="filled">is filled in</option><option value="empty">is empty</option>
            </select>
            {(op === "is" || op === "not") && <ValueInput field={cField.type === "multiselect" ? { ...cField, type: "select" } : cField} name="condValue" />}
          </>}
        </div>
      </div>

      <div className="rounded-xl border border-line p-4">
        <div className={step}>Then</div>
        <div className="grid @xl:grid-cols-3 gap-3">
          <select name="action" className="field" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
            <option value="task">Create a task</option>
            <option value="notify">Notify a teammate</option>
            <option value="set">Set a field</option>
          </select>
          {action === "task" && <>
            <select name="taskAssignee" className="field" defaultValue="" aria-label="Assign to">
              <option value="">Assign to whoever made the change</option>
              <option value="__owner">Assign to the record&rsquo;s owner</option>
              {team.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
            <select name="taskDue" className="field" defaultValue="1" aria-label="Due">
              <option value="">No due date</option><option value="0">Due the same day</option><option value="1">Due next day</option>
              <option value="3">Due in 3 days</option><option value="7">Due in a week</option>
            </select>
            <input name="taskBody" required maxLength={500} className="field @xl:col-span-3" placeholder="Task, e.g. Call {{title}} to say hello" />
          </>}
          {action === "notify" && <>
            <select name="notifyTo" className="field @xl:col-span-2" defaultValue={team[0] ?? "__actor"} aria-label="Notify">
              {team.map((e) => <option key={e} value={e}>{e}</option>)}
              <option value="__actor">Whoever made the change</option>
              <option value="__owner">The record&rsquo;s owner</option>
            </select>
            <input name="notifyText" maxLength={300} className="field @xl:col-span-3" placeholder="Message, e.g. {{title}} just moved to Won" />
          </>}
          {action === "set" && <>
            <select name="setField" className="field" value={sf} onChange={(e) => setSf(e.target.value)} aria-label="Field to set">
              <option value="">Pick a field…</option>
              {fields.filter((f) => f.key !== tf || trigger !== "field").map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
            <ValueInput field={sField} name="setValue" />
          </>}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-ink-2">
          When
          <select name="delay" className="field !h-9 !w-44" defaultValue="0">
            {delays.map(([m, l]) => <option key={m} value={m}>{l}</option>)}
          </select>
          <span className="text-[12.5px] text-muted">Delayed rules check the condition again before acting.</span>
        </label>
        {action !== "set" && <p className="text-[12.5px] text-muted mt-2">Use {"{{title}}"} for the record's name and {"{{by}}"} for who made the change.</p>}
      </div>
    </div>
  );
}
