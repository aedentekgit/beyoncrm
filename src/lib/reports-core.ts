import type { Activity, CrmRecord } from "./types";

/** Pure aggregations for the hosted CRM's Reports page. No I/O, so tests import it directly. */

/** Report periods: label, days counted for the headline numbers, months in the chart. */
export const RANGES = { "30d": { label: "Last 30 days", days: 30, months: 3 }, "90d": { label: "Last 90 days", days: 90, months: 3 }, "6m": { label: "Last 6 months", days: 182, months: 6 }, "12m": { label: "Last 12 months", days: 365, months: 12 } } as const;
export type RangeKey = keyof typeof RANGES;
export const rangeOf = (v?: string): RangeKey => (v && v in RANGES ? (v as RangeKey) : "6m");

/** The last `n` months as YYYY-MM, oldest first, ending with the month of `now`. */
export function lastMonths(n: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

/** Records created per month for the given months. */
export function perMonth(records: CrmRecord[], months: string[]) {
  const counts = new Map(months.map((m) => [m, 0]));
  for (const r of records) {
    const k = r.createdAt.slice(0, 7);
    if (counts.has(k)) counts.set(k, counts.get(k)! + 1);
  }
  return months.map((m) => ({ month: m, n: counts.get(m)! }));
}

/** Count (and optional sum of a number field) per option of a choice field, plus "(empty)". */
export function byOption(records: CrmRecord[], field: string, options: string[], valueKey?: string) {
  const rows = [...options, ""].map((o) => {
    const rs = records.filter((r) => (o === "" ? !options.includes(String(r.data[field] ?? "")) : r.data[field] === o));
    return { option: o, n: rs.length, sum: valueKey ? rs.reduce((s, r) => s + (Number(r.data[valueKey]) || 0), 0) : undefined };
  });
  return rows.filter((r) => r.option !== "" || r.n > 0);
}

/** Records created on or after `sinceIso`. */
export const createdSince = (records: CrmRecord[], sinceIso: string) => records.filter((r) => r.createdAt >= sinceIso).length;

export function taskStats(list: Activity[], today: string, sinceIso: string) {
  const tasks = list.filter((a) => a.kind === "task");
  const open = tasks.filter((t) => !t.done);
  return {
    open: open.length,
    overdue: open.filter((t) => t.due && t.due < today).length,
    doneRecently: tasks.filter((t) => t.done && (t.doneAt ?? "") >= sinceIso).length,
    rate: tasks.length ? Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100) : 0,
  };
}

/** Open and completed tasks per assignee, busiest first. */
export function tasksByAssignee(list: Activity[], today: string) {
  const m = new Map<string, { open: number; overdue: number; done: number }>();
  for (const t of list) {
    if (t.kind !== "task") continue;
    const k = t.assignee || "";
    const row = m.get(k) ?? { open: 0, overdue: 0, done: 0 };
    if (t.done) row.done++;
    else { row.open++; if (t.due && t.due < today) row.overdue++; }
    m.set(k, row);
  }
  return [...m.entries()].map(([who, r]) => ({ who, ...r })).sort((a, b) => b.open - a.open || b.done - a.done);
}

// ---- Calendar -------------------------------------------------------------------------

/** A month as weeks of YYYY-MM-DD days, Monday first, padded with the neighbouring months' days. */
export function monthGrid(ym: string): string[][] {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const weeks: string[][] = [];
  const d = new Date(start);
  do {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) { week.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); }
    weeks.push(week);
  } while (d.getUTCMonth() === m - 1);
  return weeks;
}

/** YYYY-MM plus n months. */
export function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export const validMonth = (v?: string) => (v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : undefined);
