import type { Automation, AutomationCondition, Field } from "./types";

/**
 * Pure rule matching for automations (lib/automations.ts runs them). No I/O, so tests import it directly.
 */
export type AutomationEvent =
  | { kind: "created"; data: Record<string, unknown> }
  | { kind: "changed"; before: Record<string, unknown>; after: Record<string, unknown> };

/** How a stored value compares with a rule's value: checkboxes are "yes"/"no", empty is "". */
export const norm = (v: unknown) => (v === true ? "yes" : v === false ? "no" : v == null ? "" : String(v));

/** One condition against a record's data. Multi-select values match when they include the value. */
export function conditionHolds(c: AutomationCondition, data: Record<string, unknown>): boolean {
  const raw = data[c.field];
  const v = Array.isArray(raw) ? raw.map(String) : [norm(raw)].filter(Boolean);
  const want = c.value ?? "";
  if (c.op === "empty") return v.length === 0;
  if (c.op === "filled") return v.length > 0;
  if (c.op === "is") return v.includes(want);
  return !v.includes(want);
}

export const conditionsMet = (rule: Automation, data: Record<string, unknown>) => (rule.conditions ?? []).every((c) => conditionHolds(c, data));

export function ruleMatches(rule: Automation, module: string, e: AutomationEvent): boolean {
  if (!rule.enabled || rule.module !== module) return false;
  if (!conditionsMet(rule, e.kind === "created" ? e.data : e.after)) return false;
  const t = rule.trigger;
  if (t.kind === "created") return e.kind === "created";
  if (e.kind !== "changed") return false;
  const before = norm(e.before[t.field]);
  const after = norm(e.after[t.field]);
  if (before === after) return false;
  return !t.value || after === t.value;
}

export const matchingRules = (rules: Automation[], module: string, e: AutomationEvent) => rules.filter((r) => ruleMatches(r, module, e));

/** Replaces {{name}} placeholders; unknown ones become empty. */
export const fillTemplate = (text: string, vars: Record<string, string>) => text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => vars[k] ?? "");

/** YYYY-MM-DD plus n days. */
export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Fields a rule can watch or set: plain values only (no encrypted, relation or long text fields). */
export const ruleFields = (fields: Field[]) => fields.filter((f) => !f.sensitive && f.type !== "relation" && f.type !== "longtext" && f.type !== "multiselect");

/** Fields a condition can test: as above, plus multiple choice ("includes"). */
export const conditionFields = (fields: Field[]) => fields.filter((f) => !f.sensitive && f.type !== "relation" && f.type !== "longtext");

export const DELAYS: [number, string][] = [[0, "Straight away"], [60, "After 1 hour"], [1440, "After 1 day"], [4320, "After 3 days"], [10080, "After 1 week"]];

export const MAX_RULES = 25;
