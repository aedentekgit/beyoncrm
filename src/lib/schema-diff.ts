import type { CrmRecord, CrmSchema, Field } from "./types";

/**
 * What publishing a draft changes compared with the live CRM, in plain words. Pure (no I/O), so tests
 * import it directly. `warn` marks changes that affect data people already entered. Nothing here deletes
 * data: removed modules and fields are hidden, and rolling back brings them back.
 */
export interface SchemaChange { text: string; warn?: boolean }

const filled = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const TYPE_LABEL: Partial<Record<Field["type"], string>> = { longtext: "long text", multiselect: "multi-select", select: "dropdown", relation: "link", user: "teammate" };
const typeName = (t: Field["type"]) => TYPE_LABEL[t] ?? t;

export function schemaDiff(live: CrmSchema, draft: CrmSchema, recordsOf: (moduleKey: string) => CrmRecord[]): SchemaChange[] {
  const out: SchemaChange[] = [];
  const liveMods = new Map(live.modules.map((m) => [m.key, m]));
  const draftKeys = new Set(draft.modules.map((m) => m.key));

  for (const m of live.modules) {
    if (draftKeys.has(m.key)) continue;
    const n = recordsOf(m.key).length;
    out.push(n
      ? { text: `${m.name} is removed. Its ${plural(n, "record")} will be hidden (not deleted).`, warn: true }
      : { text: `${m.name} is removed.` });
  }

  for (const d of draft.modules) {
    const l = liveMods.get(d.key);
    if (!l) { out.push({ text: `New module: ${d.name} (${plural(d.fields.length, "field")}).` }); continue; }
    const recs = recordsOf(d.key);
    if (l.name !== d.name) out.push({ text: `${l.name} is renamed to ${d.name}.` });
    const liveFields = new Map(l.fields.map((f) => [f.key, f]));
    const draftFields = new Set(d.fields.map((f) => f.key));

    for (const f of l.fields) {
      if (draftFields.has(f.key)) continue;
      const n = recs.filter((r) => filled(r.data[f.key])).length;
      out.push(n
        ? { text: `${d.name}: "${f.label}" is removed. ${plural(n, "record has", "records have")} a value in it, which will be hidden (not deleted).`, warn: true }
        : { text: `${d.name}: "${f.label}" is removed.` });
    }

    for (const f of d.fields) {
      const o = liveFields.get(f.key);
      if (!o) {
        const empty = f.required ? recs.length : 0;
        out.push(empty
          ? { text: `${d.name}: new required field "${f.label}". ${plural(empty, "existing record")} will need it filled in on the next edit.`, warn: true }
          : { text: `${d.name}: new field "${f.label}".` });
        continue;
      }
      if (o.label !== f.label) out.push({ text: `${d.name}: "${o.label}" is renamed to "${f.label}".` });
      if (o.type !== f.type) {
        const n = recs.filter((r) => filled(r.data[f.key])).length;
        out.push({ text: `${d.name}: "${f.label}" changes from ${typeName(o.type)} to ${typeName(f.type)}.${n ? ` Check the ${plural(n, "value")} already saved still make sense.` : ""}`, warn: n > 0 });
      }
      if (f.required && !o.required) {
        const n = recs.filter((r) => !filled(r.data[f.key])).length;
        out.push({ text: `${d.name}: "${f.label}" becomes required.${n ? ` ${plural(n, "record is", "records are")} empty there and will need it on the next edit.` : ""}`, warn: n > 0 });
      }
      if (f.sensitive !== o.sensitive && f.sensitive) out.push({ text: `${d.name}: "${f.label}" will be encrypted for new and edited values.` });
      if ((f.visibleTo ?? "everyone") !== (o.visibleTo ?? "everyone")) out.push({ text: `${d.name}: who can see "${f.label}" changes to ${f.visibleTo ?? "everyone"}.` });
      if ((f.type === "select" || f.type === "multiselect") && o.options) {
        const gone = o.options.filter((x) => !(f.options ?? []).includes(x));
        for (const opt of gone) {
          const n = recs.filter((r) => {
            const v = r.data[f.key];
            return Array.isArray(v) ? v.includes(opt) : v === opt;
          }).length;
          out.push(n
            ? { text: `${d.name}: option "${opt}" is removed from "${f.label}", but ${plural(n, "record uses", "records use")} it.`, warn: true }
            : { text: `${d.name}: option "${opt}" is removed from "${f.label}".` });
        }
      }
    }
    if (l.pipelineField !== d.pipelineField) out.push({ text: d.pipelineField ? `${d.name}: the pipeline board now uses "${d.fields.find((f) => f.key === d.pipelineField)?.label ?? d.pipelineField}".` : `${d.name}: the pipeline board is turned off.` });
  }
  return out;
}

/** Whether two schemas mean the same CRM: ignores internal ids, property order and default values. */
export function sameSchema(a: CrmSchema, b: CrmSchema): boolean {
  const canon = (s: CrmSchema) => JSON.stringify(s.modules.map((m) => [
    m.key, m.name, m.singular, m.icon, m.pipelineField ?? "", m.valueField ?? "",
    m.fields.map((f) => [f.key, f.label, f.type, !!f.required, !!f.sensitive, f.options ?? [], f.relation ?? "", f.showInTable !== false, f.visibleTo ?? "everyone"]),
  ]));
  return canon(a) === canon(b);
}
