import type { Field, FieldType, Module } from "./types";

/**
 * "Build from a spreadsheet": guesses a module and its fields from a CSV's header row and values, and
 * turns each row into form input the normal record checks accept. Pure (no I/O), so tests import it.
 * Guessing is conservative: when a column doesn't clearly fit a type, it stays plain text.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^(https?:\/\/|www\.)[^\s]+\.[^\s]+$/i;
const PHONE = /^\+?[\d\s().-]{7,20}$/;
const MONEY_SIGN = /^[\s]*[$€£₹¥][\s]*|[\s]*[$€£₹¥][\s]*$/g;
const NUMBER = /^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/;
const YES = /^(yes|y|true|1|x|✓|✔|on)$/i;
const NO = /^(no|n|false|0|off|)$/i;
const MONEY_HEADER = /\b(amount|price|value|revenue|cost|fee|budget|total|salary|deal size|mrr|arr)\b/i;
const LONG_HEADER = /\b(notes?|description|comments?|details|remarks|address)\b/i;
const STAGE_HEADER = /\b(stage|status|pipeline|phase)\b/i;
const TITLE_HEADER = /\b(name|title|company|organi[sz]ation|subject|deal)\b/i;

/** "2026-03-14", "14/03/2026", "3/14/2026", "14-03-2026", "14.03.2026" → ISO date, or null. */
export function toIsoDate(raw: string, dayFirst = true): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (r) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) {
    const a = +r[1], b = +r[2];
    y = +r[3];
    // Unambiguous when one part is over 12; otherwise follow the column's guess (day first by default).
    if (a > 12) [d, m] = [a, b];
    else if (b > 12) [m, d] = [a, b];
    else [d, m] = dayFirst ? [a, b] : [b, a];
  } else return null;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2200) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Whether a column of slash dates writes the month first (any value like 3/14/2026). */
function monthFirst(values: string[]) {
  return values.some((v) => { const r = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}$/); return !!r && +r[1] <= 12 && +r[2] > 12; });
}

const cleanNumber = (v: string) => v.replace(MONEY_SIGN, "").replace(/\s/g, "");

/** camelCase key from a header: "Deal value (₹)" → "dealValue". Always starts with a letter. */
export function keyFrom(label: string, used: Set<string>): string {
  const words = label.normalize("NFKD").replace(/[^\w\s]/g, " ").replace(/_/g, " ").trim().split(/\s+/).filter(Boolean);
  let key = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("").replace(/[^a-zA-Z0-9]/g, "");
  if (!/^[a-zA-Z]/.test(key)) key = `f${key}`;
  key = key.slice(0, 40) || "field";
  let k = key, n = 2;
  while (used.has(k)) k = `${key}${n++}`;
  used.add(k);
  return k;
}

export interface SheetColumn { index: number; field: Field; dayFirst: boolean }

function guessType(header: string, values: string[]): { type: FieldType; options?: string[] } {
  const v = values.map((x) => x.trim()).filter(Boolean);
  if (!v.length) return { type: LONG_HEADER.test(header) ? "longtext" : "text" };
  const all = (re: RegExp | ((s: string) => boolean)) => v.every((x) => (typeof re === "function" ? re(x) : re.test(x)));
  if (all(EMAIL)) return { type: "email" };
  if (all(URL_RE)) return { type: "url" };
  if (all((x) => toIsoDate(x) !== null)) return { type: "date" };
  if (all((x) => YES.test(x) || NO.test(x)) && v.some((x) => YES.test(x)) && !all(/^[01]$/)) return { type: "checkbox" };
  const hasSign = v.some((x) => /[$€£₹¥]/.test(x));
  if (all((x) => NUMBER.test(cleanNumber(x)))) {
    if (hasSign || MONEY_HEADER.test(header)) return { type: "currency" };
    // Long digit strings with no decimals in a "phone"/"mobile" column are phone numbers, not amounts.
    if (/\b(phone|mobile|tel|whatsapp|contact)\b/i.test(header)) return { type: "phone" };
    return { type: "number" };
  }
  if (all(PHONE) && v.every((x) => x.replace(/\D/g, "").length >= 7)) return { type: "phone" };
  // A short list of repeated values: a dropdown (stages, sources, categories).
  const distinct = [...new Set(v)];
  if (v.length >= 4 && distinct.length <= 12 && distinct.length <= Math.ceil(v.length * 0.6) && distinct.every((x) => x.length <= 40)) {
    return { type: "select", options: distinct };
  }
  if (LONG_HEADER.test(header) || v.some((x) => x.length > 120 || x.includes("\n"))) return { type: "longtext" };
  return { type: "text" };
}

/** Singular of a plain English plural: "Leads" → "Lead", "Companies" → "Company". */
export function singularOf(name: string): string {
  if (/ies$/i.test(name)) return name.slice(0, -3) + "y";
  if (/(ss|us)$/i.test(name)) return name;
  if (/(ches|shes|xes|ses)$/i.test(name)) return name.slice(0, -2);
  if (/s$/i.test(name)) return name.slice(0, -1);
  return name;
}

/** Module name from a file name: "my_leads-2026.csv" → "My leads". */
export function moduleNameFrom(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\b(19|20)\d{2}\b/g, "").replace(/\s+/g, " ").trim();
  const name = base ? base[0].toUpperCase() + base.slice(1).toLowerCase() : "Records";
  return name.slice(0, 40);
}

/** Up to 60 columns become fields; the clearest "name" column goes first (it's the record's title). */
export function inferSheet(fileName: string, header: string[], rows: string[][]): { module: Module; columns: SheetColumn[] } {
  const used = new Set<string>();
  const cols: SheetColumn[] = [];
  const seen = new Set<string>();
  header.slice(0, 60).forEach((h, index) => {
    const label = h.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!label || seen.has(label.toLowerCase())) return;
    seen.add(label.toLowerCase());
    const values = rows.slice(0, 500).map((r) => (r[index] ?? "").trim());
    const g = guessType(label, values);
    const field: Field = { id: `f_${index}`, key: keyFrom(label, used), label, type: g.type, ...(g.options && { options: g.options }) };
    cols.push({ index, field, dayFirst: !monthFirst(values) });
  });

  // Title first: a "name"-like text column, else the first text column.
  const titleAt = Math.max(0, cols.findIndex((c) => c.field.type === "text" && TITLE_HEADER.test(c.field.label)));
  const title = cols.findIndex((c, i) => i === titleAt && (c.field.type === "text" || c.field.type === "email"));
  if (title > 0) cols.unshift(...cols.splice(title, 1));
  if (cols[0]?.field.type === "select") { cols[0].field.type = "text"; delete cols[0].field.options; }
  cols.forEach((c, i) => { c.field.showInTable = i < 6; });

  const name = moduleNameFrom(fileName);
  const stage = cols.find((c) => c.field.type === "select" && STAGE_HEADER.test(c.field.label));
  const value = cols.find((c) => c.field.type === "currency");
  const key = keyFrom(name, new Set()) || "records";
  const module: Module = {
    id: `m_${key}`, key, name, singular: singularOf(name), icon: stage ? "TrendingUp" : cols.some((c) => c.field.type === "email" || c.field.type === "phone") ? "Users" : "FolderKanban",
    fields: cols.map((c) => c.field),
    ...(stage && { pipelineField: stage.field.key }),
    ...(stage && value && { valueField: value.field.key }),
  };
  return { module, columns: cols };
}

/** One spreadsheet row as record-form input (values the normal checks in coerce() accept). */
export function rowInput(columns: SheetColumn[], cells: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of columns) {
    const raw = (cells[c.index] ?? "").trim();
    if (!raw) continue;
    const t = c.field.type;
    if (t === "date") { const iso = toIsoDate(raw, c.dayFirst); if (iso) out[c.field.key] = iso; }
    else if (t === "checkbox") { if (YES.test(raw)) out[c.field.key] = "on"; }
    else if (t === "number" || t === "currency") out[c.field.key] = cleanNumber(raw).replace(/,/g, "");
    else if (t === "url") out[c.field.key] = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    else out[c.field.key] = raw;
  }
  return out;
}
