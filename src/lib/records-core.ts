import type { CrmRecord, CrmSchema, Field, Module } from "./types";

/**
 * Pure record helpers (owners, duplicates, multi-select values). No I/O, so tests import it directly.
 */

/** Who a record belongs to: its owner, else whoever created it. Lower-case. */
export const ownerOf = (r: CrmRecord) => (r.owner ?? r.createdBy ?? "").toLowerCase();

/** Fields used to spot duplicates: plain (not encrypted) email and phone fields. */
export const dedupeFields = (mod: Module) => mod.fields.filter((f) => !f.sensitive && (f.type === "email" || f.type === "phone"));

/** Comparable form of an email (lower-case) or phone (its last 10 digits). Empty when too short to compare. */
export function dedupeKey(f: Field, v: unknown): string {
  if (typeof v !== "string" || !v.trim()) return "";
  if (f.type === "email") return v.trim().toLowerCase();
  const digits = v.replace(/\D/g, "");
  return digits.length >= 6 ? digits.slice(-10) : "";
}

/** The first existing record that shares an email or phone with `data`, and the field that matched. */
export function findDuplicate(mod: Module, records: CrmRecord[], data: Record<string, unknown>, exceptId?: string): { record: CrmRecord; field: Field } | undefined {
  for (const f of dedupeFields(mod)) {
    const k = dedupeKey(f, data[f.key]);
    if (!k) continue;
    const record = records.find((r) => r.id !== exceptId && dedupeKey(f, r.data[f.key]) === k);
    if (record) return { record, field: f };
  }
  return undefined;
}

/** Multi-select values are stored as string arrays; forms send them joined with ";". */
export function splitMulti(raw: string, options: string[] = []): { values: string[]; bad: string[] } {
  const parts = raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean);
  const values: string[] = [];
  const bad: string[] = [];
  for (const p of parts) {
    const o = options.find((x) => x.toLowerCase() === p.toLowerCase());
    if (o) { if (!values.includes(o)) values.push(o); } else bad.push(p);
  }
  return { values, bad };
}

export const RATING_MAX = 5;

/** A module that points at `target` through a relation field, e.g. Deals → Company. */
export interface RelatedList { module: Module; field: Field; records: CrmRecord[] }

/**
 * Records in other modules that link to this record, grouped by module and relation field
 * (a Company page lists its Contacts and Deals). `fieldOk` hides fields the viewer can't see.
 */
export function relatedLists(schema: CrmSchema, target: string, rid: string, recordsOf: (moduleKey: string) => CrmRecord[], fieldOk: (m: Module, f: Field) => boolean = () => true): RelatedList[] {
  const out: RelatedList[] = [];
  for (const m of schema.modules) {
    for (const f of m.fields) {
      if (f.type !== "relation" || f.relation !== target || f.sensitive || !fieldOk(m, f)) continue;
      out.push({ module: m, field: f, records: recordsOf(m.key).filter((r) => r.data[f.key] === rid) });
    }
  }
  return out;
}
