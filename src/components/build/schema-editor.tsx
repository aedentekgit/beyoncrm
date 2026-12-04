"use client";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Columns3, Eye, Lock, Plus, Trash2 } from "lucide-react";
import type { CrmSchema, Field, FieldAccess, FieldType, Module } from "@/lib/types";
import { ENCRYPTABLE, ICONS, keyify } from "@/lib/templates";
import { Icon } from "../icon";
import { Button } from "../ui";
import { confirmDialog } from "../confirm-dialog";

export const FIELD_TYPES: { v: FieldType; l: string }[] = [
  { v: "text", l: "Text" }, { v: "longtext", l: "Long text" }, { v: "email", l: "Email" }, { v: "phone", l: "Phone" },
  { v: "number", l: "Number" }, { v: "currency", l: "Money" }, { v: "date", l: "Date" }, { v: "select", l: "Choice" },
  { v: "checkbox", l: "Yes / no" }, { v: "url", l: "Link" }, { v: "relation", l: "Link to record" },
  { v: "multiselect", l: "Multiple choice" }, { v: "rating", l: "Rating (1–5)" }, { v: "user", l: "Teammate" },
];
export const COLORS = ["#3355FF", "#0F9D7A", "#E2552D", "#7C4DFF", "#D9A400", "#0B0D12", "#E0457B", "#0891B2"];
const uid = () => Math.random().toString(36).slice(2, 10);

/** Edit modules and fields by hand. The workspace owns the draft; changes come back through `update`. */
export function SchemaEditor({ schema, savedKeys, update, sel, setSel, limit, planName, onLimit, color, setColor }: {
  schema: CrmSchema;
  /** Field keys already saved, which must not change (stored records use them). */
  savedKeys: Set<string>;
  update: (fn: (s: CrmSchema) => void) => void;
  sel?: string;
  setSel: (id: string | undefined) => void;
  limit: number;
  planName: string;
  onLimit: () => void;
  color: string;
  setColor: (c: string) => void;
}) {
  const mod = schema.modules.find((m) => m.id === sel) ?? schema.modules[0];
  const updMod = (fn: (m: Module) => void) => update((s) => fn(s.modules.find((m) => m.id === mod.id)!));
  const updField = (fid: string, patch: Partial<Field>) => updMod((m) => Object.assign(m.fields.find((f) => f.id === fid)!, patch));
  const atLimit = schema.modules.length >= limit;

  const addModule = () => {
    if (atLimit) return onLimit();
    const id = `m_${uid()}`;
    update((s) => {
      let k = "newModule", i = 2;
      while (s.modules.some((m) => m.key === k)) k = `newModule${i++}`;
      s.modules.push({ id, key: k, name: "New module", singular: "Record", icon: "Package", fields: [{ id: uid(), key: "name", label: "Name", type: "text", required: true, showInTable: true }] });
    });
    setSel(id);
  };

  const selectFields = mod?.fields.filter((f) => f.type === "select") ?? [];
  const numFields = mod?.fields.filter((f) => f.type === "currency" || f.type === "number") ?? [];

  return (
    <div className="space-y-4">
      {/* Brand colour */}
      <section className="rounded-2xl border border-line bg-white p-4">
        <div className="text-[13px] font-medium mb-2.5">Brand colour</div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Brand colour">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color.toLowerCase() === c.toLowerCase()} onClick={() => setColor(c)} aria-label={c}
              className={clsx("size-7 rounded-full border-2 cursor-pointer transition", color.toLowerCase() === c.toLowerCase() ? "border-ink scale-110" : "border-white shadow")} style={{ background: c }} />
          ))}
        </div>
      </section>

      {/* Modules */}
      <section className="rounded-2xl border border-line bg-white p-2">
        <div className="flex items-center justify-between px-2 pt-1.5 pb-2">
          <span className="text-[13px] font-medium">Modules</span>
          <span className={clsx("text-[12px]", atLimit ? "text-amber" : "text-faint")}>{schema.modules.length} of {limit} on {planName}</span>
        </div>
        <div className="flex flex-wrap gap-1.5 px-1 pb-1">
          {schema.modules.map((m) => (
            <button key={m.id} type="button" onClick={() => setSel(m.id)}
              className={clsx("h-9 px-3 rounded-lg text-[13.5px] inline-flex items-center gap-2 cursor-pointer border transition",
                m.id === mod?.id ? "bg-brand-soft text-brand-ink border-brand/25 font-medium" : "border-line text-ink-2 hover:bg-paper")}>
              <Icon name={m.icon} className="size-4" /> {m.name}
              <span className="text-[11px] font-mono text-faint">{m.fields.length}</span>
            </button>
          ))}
          <button type="button" onClick={addModule}
            className={clsx("h-9 px-3 rounded-lg text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer border border-dashed transition",
              atLimit ? "border-amber/40 text-[#7a5200] bg-amber-soft/60 hover:bg-amber-soft" : "border-brand/40 text-brand hover:bg-brand-soft")}>
            {atLimit ? <Lock className="size-3.5" /> : <Plus className="size-4" />} {atLimit ? `Module ${limit + 1} · paid plans` : "Add module"}
          </button>
        </div>
      </section>

      {mod && (
        <>
          <section className="rounded-2xl border border-line bg-white p-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="label">Module name (plural)</label><input className="field" value={mod.name} maxLength={40} onChange={(e) => updMod((m) => { m.name = e.target.value; })} /></div>
              <div><label className="label">One record is called</label><input className="field" value={mod.singular} maxLength={40} onChange={(e) => updMod((m) => { m.singular = e.target.value; })} /></div>
              <div>
                <label className="label">Icon</label>
                <select className="field" value={mod.icon} onChange={(e) => updMod((m) => { m.icon = e.target.value; })}>
                  {ICONS.map((i) => <option key={i}>{i}</option>)}
                </select>
              </div>
              <div>
                <label className="label flex items-center gap-1.5"><Columns3 className="size-3.5" /> Kanban board</label>
                <select className="field" value={mod.pipelineField ?? ""} onChange={(e) => updMod((m) => { m.pipelineField = e.target.value || undefined; })}>
                  <option value="">No board</option>
                  {selectFields.map((f) => <option key={f.key} value={f.key}>Stages from “{f.label}”</option>)}
                </select>
              </div>
              {mod.pipelineField && (
                <div>
                  <label className="label">Total per stage</label>
                  <select className="field" value={mod.valueField ?? ""} onChange={(e) => updMod((m) => { m.valueField = e.target.value || undefined; })}>
                    <option value="">Nothing</option>
                    {numFields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="mt-3 flex justify-end">
              <Button variant="ghost" size="sm" className="text-coral" disabled={schema.modules.length < 2}
                onClick={async () => {
                  const target = mod;
                  const ok = await confirmDialog({
                    title: `Delete the ${target.name} module?`,
                    body: "It's removed from the draft. Its records stay stored but hidden. Nothing changes for your team until you publish.",
                    confirmLabel: "Delete module",
                  });
                  if (!ok) return;
                  update((s) => { s.modules = s.modules.filter((m) => m.id !== target.id); });
                  setSel(schema.modules.find((m) => m.id !== target.id)?.id);
                }}>
                <Trash2 className="size-4" /> Delete module
              </Button>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <span className="text-[13px] font-medium">Fields</span>
              <span className="text-[12px] text-faint">The first field is the record&rsquo;s title</span>
            </div>
            <ul>
              {mod.fields.map((f, i) => (
                <li key={f.id} className="px-4 py-3 border-b border-line last:border-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <input className="field !h-9 flex-1 min-w-[140px]" value={f.label} maxLength={60} aria-label="Field label"
                      onChange={(e) => updField(f.id, { label: e.target.value, ...(!savedKeys.has(f.key) ? { key: uniqueKey(mod, e.target.value, f.id) } : {}) })} />
                    <select className="field !h-9 !w-[140px]" value={f.type} aria-label="Field type"
                      onChange={(e) => updField(f.id, {
                        type: e.target.value as FieldType,
                        options: e.target.value === "select" || e.target.value === "multiselect" ? f.options ?? ["Option 1", "Option 2"] : undefined,
                        relation: e.target.value === "relation" ? schema.modules.find((m) => m.id !== mod.id)?.key : undefined,
                        ...(ENCRYPTABLE.has(e.target.value) ? {} : { sensitive: false }),
                      })}>
                      {FIELD_TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
                    </select>
                    <div className="flex">
                      <IconBtn label="Move up" disabled={i === 0} onClick={() => updMod((m) => { [m.fields[i - 1], m.fields[i]] = [m.fields[i], m.fields[i - 1]]; })}><ArrowUp className="size-4" /></IconBtn>
                      <IconBtn label="Move down" disabled={i === mod.fields.length - 1} onClick={() => updMod((m) => { [m.fields[i + 1], m.fields[i]] = [m.fields[i], m.fields[i + 1]]; })}><ArrowDown className="size-4" /></IconBtn>
                      <IconBtn label="Delete field" disabled={mod.fields.length < 2} onClick={() => updMod((m) => { m.fields = m.fields.filter((x) => x.id !== f.id); })}><Trash2 className="size-4" /></IconBtn>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Toggle on={!!f.required} onClick={() => updField(f.id, { required: !f.required })}>Required</Toggle>
                    {ENCRYPTABLE.has(f.type) && <Toggle on={!!f.sensitive} onClick={() => updField(f.id, { sensitive: !f.sensitive })} tone="brand"><Lock className="size-3" /> Encrypt</Toggle>}
                    <Toggle on={f.showInTable !== false} onClick={() => updField(f.id, { showInTable: f.showInTable === false })}><Eye className="size-3" /> In list</Toggle>
                    {i > 0 && (
                      <select value={f.visibleTo ?? "everyone"} aria-label="Who can see this field"
                        onChange={(e) => updField(f.id, { visibleTo: e.target.value === "everyone" ? undefined : (e.target.value as FieldAccess) })}
                        className={clsx("h-7 px-1.5 rounded-md text-[12px] font-medium border cursor-pointer", f.visibleTo ? "bg-amber-soft text-[#7a5200] border-amber/30" : "bg-white text-muted border-line")}>
                        <option value="everyone">Everyone sees</option>
                        <option value="editors">Hide from viewers</option>
                        <option value="admins">Admins only</option>
                      </select>
                    )}
                  </div>
                  {(f.type === "select" || f.type === "multiselect") && (
                    <input className="field !h-9 text-[13px] mt-2" value={(f.options ?? []).join(", ")} placeholder="Choices, separated by commas" aria-label={`${f.label} choices`}
                      onChange={(e) => updField(f.id, { options: e.target.value.split(",").map((s) => s.trimStart()).filter((s, idx, arr) => s || idx === arr.length - 1) })}
                      onBlur={(e) => updField(f.id, { options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} />
                  )}
                  {f.type === "relation" && (
                    <div className="mt-2 flex items-center gap-2 text-[13px] text-muted">
                      Links to
                      <select className="field !h-9 !w-48" value={f.relation ?? ""} onChange={(e) => updField(f.id, { relation: e.target.value || undefined })}>
                        <option value="">Choose a module…</option>
                        {schema.modules.filter((m) => m.id !== mod.id).map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
                      </select>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="p-2 border-t border-line">
              <Button variant="ghost" size="sm" className="text-brand"
                onClick={() => updMod((m) => { m.fields.push({ id: uid(), key: uniqueKey(m, "New field", ""), label: "New field", type: "text", showInTable: true }); })}>
                <Plus className="size-4" /> Add field
              </Button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function uniqueKey(m: Module, label: string, selfId: string) {
  const base = keyify(label);
  let k = base, i = 2;
  while (m.fields.some((f) => f.key === k && f.id !== selfId)) k = `${base}${i++}`;
  return k;
}

function Toggle({ on, onClick, children, tone }: { on: boolean; onClick: () => void; children: React.ReactNode; tone?: "brand" }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={clsx("h-7 px-2.5 rounded-md text-[12px] font-medium inline-flex items-center gap-1 border transition cursor-pointer",
        on ? (tone === "brand" ? "bg-brand text-white border-brand" : "bg-brand-soft text-brand-ink border-brand/30") : "bg-white text-muted border-line hover:border-line-strong")}>
      {children}
    </button>
  );
}

function IconBtn({ children, label, ...p }: React.ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className="size-8 grid place-items-center rounded-md text-muted hover:bg-paper hover:text-ink disabled:opacity-30 cursor-pointer">{children}</button>;
}
