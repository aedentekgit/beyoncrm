"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Check, Columns3, Loader2, Lock, MousePointerClick, Monitor, Plus, Search, Smartphone, Sparkles, Table2, X } from "lucide-react";
import type { CrmSchema, Field, Module } from "@/lib/types";
import { Icon } from "../icon";

const PEOPLE = ["Ananya Rao", "Rahul Mehta", "Priya Nair", "Arjun Shah"];
const COMPANIES = ["Acme Traders", "Blue Ocean Pvt Ltd", "Nova Labs", "Sunrise Foods"];
const DATES = ["12 Dec 2026", "03 Jan 2027", "18 Jan 2027", "27 Feb 2027"];
const MONEY = ["$12,400", "$4,800", "$27,000", "$9,350"];
const NUMS = ["12", "48", "7", "25"];

/** Believable sample values so the preview reads like a real CRM, not a form. */
function sample(mod: Module, f: Field, i: number, first: boolean): string {
  const label = f.label.toLowerCase();
  const company = /company|account|business|organi[sz]ation|firm|vendor|supplier/.test(label) || (mod.icon === "Building2" && !/person|contact/.test(label));
  const person = !company && (["Users", "UserPlus", "GraduationCap", "Heart"].includes(mod.icon) || /name|contact|lead|student|patient|client|customer/.test(label));
  switch (f.type) {
    case "email": return `${PEOPLE[i].split(" ")[0].toLowerCase()}@example.com`;
    case "phone": return f.sensitive ? `+91 98••• ••${210 + i}` : `+91 98450 1${2345 + i * 1111}`.slice(0, 15);
    case "currency": return MONEY[i];
    case "number": return NUMS[i];
    case "date": return DATES[i];
    case "select": return f.options?.length ? f.options[i % f.options.length] : "—";
    case "checkbox": return i % 2 ? "—" : "✓";
    case "multiselect": return f.options?.length ? f.options.slice(0, 1 + (i % 2)).join(", ") : "—";
    case "rating": return "★".repeat(5 - (i % 3)) + "☆".repeat(i % 3);
    case "user": return PEOPLE[(i + 1) % 4];
    case "url": return ["acme.com", "blueocean.in", "novalabs.io", "sunrise.co"][i];
    case "relation": return COMPANIES[i];
    case "longtext": return ["Called and shared the brochure", "Asked for a quote next week", "Visit booked for Friday", "Waiting on approval"][i];
    default:
      if (f.sensitive) return "•••• 4821";
      if (first) return company && !person ? COMPANIES[i] : person ? PEOPLE[i] : `${mod.singular} #${101 + i}`;
      return company ? COMPANIES[i] : person ? PEOPLE[(i + 2) % 4] : `${f.label} ${i + 1}`;
  }
}

export function Preview({ schema, name, color, sel, onSelect, host, state }: {
  schema: CrmSchema | null; name: string; color: string; sel?: string; onSelect?: (id: string) => void; host: string;
  /** empty: nothing built yet; building: the first draft is being made. */
  state?: "empty" | "choosing" | "building";
}) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const mod = schema?.modules.find((m) => m.id === sel) ?? schema?.modules[0];

  // Fields added or changed since the last render (e.g. by an AI change) are shown as columns with a
  // "New" badge, and the preview jumps to the module they're in, so a change is always visible.
  const prev = useRef<CrmSchema | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    const before = prev.current;
    prev.current = schema;
    if (!before || !schema) return;
    const old = new Map(before.modules.flatMap((m) => m.fields.map((f) => [`${m.key}.${f.key}`, JSON.stringify([f.label, f.type, f.options, f.sensitive, f.required])] as const)));
    const oldMods = new Set(before.modules.map((m) => m.key));
    const added = schema.modules.find((m) => !oldMods.has(m.key));
    const changed = schema.modules.filter((m) => oldMods.has(m.key)).flatMap((m) => m.fields
      .filter((f) => old.get(`${m.key}.${f.key}`) !== JSON.stringify([f.label, f.type, f.options, f.sensitive, f.required])).map((f) => `${m.key}.${f.key}`));
    if (!changed.length && !added) return;
    setFresh(new Set(changed));
    const target = added ?? schema.modules.find((m) => changed.some((k) => k.startsWith(`${m.key}.`)));
    if (target && target.id !== mod?.id) onSelect?.(target.id);
  }, [schema]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="h-full flex flex-col min-w-0">
      <div className="h-12 shrink-0 px-4 flex items-center gap-3 border-b border-black/[.06] bg-white/70 backdrop-blur">
        <span className="text-[13.5px] font-semibold inline-flex items-center gap-2"><span className="relative flex size-2"><span className="absolute inset-0 rounded-full bg-mint/50 animate-ping motion-reduce:animate-none" /><span className="relative size-2 rounded-full bg-mint" /></span>Live preview</span>
        <div className="flex items-center rounded-lg bg-black/[.04] p-0.5" role="radiogroup" aria-label="Device">
          {([["desktop", Monitor], ["mobile", Smartphone]] as const).map(([d, I]) => (
            <button key={d} type="button" onClick={() => setDevice(d)} aria-label={d === "desktop" ? "Desktop view" : "Phone view"} aria-pressed={device === d}
              className={clsx("size-7 grid place-items-center rounded-md cursor-pointer", device === d ? "bg-white shadow-sm text-ink" : "text-muted hover:text-ink")}>
              <I className="size-4" />
            </button>
          ))}
        </div>
        <span className="ml-auto truncate font-mono text-[12px] text-faint">{host}</span>
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,.07)_1px,transparent_0)] [background-size:18px_18px]">
        <div className={clsx("mx-auto h-full min-h-[460px] rounded-2xl border border-black/[.08] bg-white shadow-[0_24px_60px_-28px_rgba(15,23,42,.35)] overflow-hidden flex flex-col transition-[max-width] duration-300",
          device === "mobile" ? "max-w-[390px]" : "max-w-[1100px]")}>
          {/* Browser bar */}
          <div className="h-9 shrink-0 px-3 flex items-center gap-1.5 border-b border-line bg-paper">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-3 h-5 px-2.5 rounded-md bg-white border border-line text-[11px] font-mono text-muted flex items-center truncate">{host}</span>
          </div>

          {!schema || !mod ? (
            <div className="relative flex-1 min-h-0 overflow-hidden">
              <GhostCrm mobile={device === "mobile"} />
              <div className="absolute inset-0 grid place-items-center p-6 bg-gradient-to-b from-white/40 via-white/75 to-white/40">
                <div className="max-w-[340px] text-center rounded-2xl bg-white/90 backdrop-blur px-6 py-5 shadow-[0_18px_40px_-24px_rgba(15,23,42,.45)] ring-1 ring-black/[.05]">
                  <span className="mx-auto size-11 rounded-xl bg-brand-soft text-brand grid place-items-center">
                    {state === "building" ? <Loader2 className="size-5 animate-spin" /> : state === "choosing" ? <MousePointerClick className="size-5" /> : <Sparkles className="size-5" />}
                  </span>
                  <div className="mt-3 font-semibold text-[15px]">
                    {state === "building" ? "Building your CRM…" : state === "choosing" ? "One last choice" : "Your CRM appears here"}
                  </div>
                  <p className="mt-1 text-[13px] text-muted leading-relaxed">
                    {state === "building" ? "Modules, fields and the pipeline appear here in a moment."
                      : state === "choosing" ? "Pick Quick CRM or Custom CRM on the left, and you'll see it take shape here."
                      : "Describe your business in the chat, answer a few quick questions, and watch it take shape."}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className={clsx("flex-1 min-h-0 flex", device === "mobile" && "flex-col")}>
              {/* CRM sidebar (top tabs on phones) */}
              <aside className={clsx("shrink-0 bg-[#f7f7f5]", device === "mobile" ? "border-b border-line px-2 py-2" : "w-[190px] border-r border-line p-3")}>
                {device === "desktop" && (
                  <div className="flex items-center gap-2 px-1.5 mb-4">
                    <span className="size-6 rounded-md grid place-items-center text-white text-[12px] font-semibold" style={{ background: color }}>{(name || "C").slice(0, 1).toUpperCase()}</span>
                    <span className="text-[13px] font-semibold truncate">{name || "Your CRM"}</span>
                  </div>
                )}
                <nav className={clsx(device === "mobile" ? "flex gap-1 overflow-x-auto [scrollbar-width:none]" : "space-y-0.5")}>
                  {schema.modules.map((m) => (
                    <button key={m.id} type="button" onClick={() => onSelect?.(m.id)}
                      className={clsx("flex items-center gap-2 h-8 px-2 rounded-md text-[12.5px] whitespace-nowrap cursor-pointer", device === "desktop" && "w-full",
                        m.id === mod.id ? "bg-white font-medium shadow-[0_0_0_1px_rgba(15,23,42,.06)]" : "text-ink-2 hover:bg-black/[.04]")}
                      style={m.id === mod.id ? { color } : undefined}>
                      <Icon name={m.icon} className="size-3.5 shrink-0" /> <span className="truncate">{m.name}</span>
                    </button>
                  ))}
                </nav>
              </aside>

              {/* Module page: a working mock-up (search, open a record, add one) with sample data. */}
              <ModulePreview key={mod.id} mod={mod} color={color} mobile={device === "mobile"} fresh={fresh} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** A faded outline of a CRM (sidebar, toolbar, pipeline) shown behind the empty state. */
function GhostCrm({ mobile }: { mobile: boolean }) {
  const bar = "rounded bg-black/[.06]";
  return (
    <div aria-hidden className={clsx("absolute inset-0 flex", mobile && "flex-col")}>
      <div className={clsx("shrink-0 bg-[#f7f7f5]", mobile ? "h-11 border-b border-line flex items-center gap-2 px-3" : "w-[190px] border-r border-line p-4 space-y-3")}>
        {mobile ? [40, 56, 48].map((w) => <div key={w} className={clsx("h-5", bar)} style={{ width: w }} />) : (
          <>
            <div className="flex items-center gap-2 mb-5"><div className="size-6 rounded-md bg-brand/20" /><div className={clsx("h-3 w-24", bar)} /></div>
            {[80, 64, 72, 56].map((w, i) => <div key={i} className={clsx("h-3", bar)} style={{ width: `${w}%` }} />)}
          </>
        )}
      </div>
      <div className="flex-1 min-w-0 p-5">
        <div className="flex items-center gap-3 mb-5"><div className={clsx("h-4 w-32", bar)} /><div className={clsx("ml-auto h-7 w-20 rounded-lg", "bg-black/[.05]")} /></div>
        <div className={clsx("grid gap-3", mobile ? "grid-cols-1" : "grid-cols-3")}>
          {(mobile ? [3] : [3, 2, 1]).map((n, c) => (
            <div key={c} className="rounded-xl bg-[#f7f7f5] p-2.5 space-y-2">
              <div className={clsx("h-2.5 w-16 mb-3", bar)} />
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className="rounded-lg bg-white border border-black/[.05] p-2.5 space-y-1.5">
                  <div className={clsx("h-2.5 w-3/4", bar)} /><div className={clsx("h-2 w-1/2", bar)} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

type Row = Record<string, string>;

/** One module of the preview: table or board, search, a record panel and a "New" form. Nothing is saved. */
function ModulePreview({ mod, color, mobile, fresh }: { mod: Module; color: string; mobile: boolean; fresh: Set<string> }) {
  const [view, setView] = useState<"table" | "board">("table");
  const [q, setQ] = useState("");
  const [added, setAdded] = useState<Row[]>([]);
  const [open, setOpen] = useState<number | "new" | null>(null);
  const pipe = mod.pipelineField ? mod.fields.find((f) => f.key === mod.pipelineField) : undefined;
  const isFresh = (f: Field) => fresh.has(`${mod.key}.${f.key}`);

  const base = useMemo<Row[]>(() => [0, 1, 2, 3].map((i) => Object.fromEntries(mod.fields.map((f, fi) => [f.key, sample(mod, f, i, fi === 0)]))), [mod]);
  const rows = [...added, ...base];
  const shown = rows.map((r, i) => ({ r, i })).filter(({ r }) => !q.trim() || Object.values(r).some((v) => v.toLowerCase().includes(q.trim().toLowerCase())));

  // Table columns: the module's table fields, plus any field that just changed (even if it's not a column).
  const tableCols = mod.fields.filter((f) => f.showInTable !== false).slice(0, mobile ? 2 : 5);
  const cols = [...tableCols, ...mod.fields.filter((f) => isFresh(f) && !tableCols.includes(f))];
  const hidden = mod.fields.filter((f) => !cols.includes(f));
  const showBoard = view === "board" && !!pipe;
  const valueF = mod.fields.find((f) => f.key === mod.valueField);
  const one = mod.singular.toLowerCase();

  const cell = (f: Field, v: string) => f.type === "select" || f.type === "multiselect"
    ? <span className="px-1.5 py-0.5 rounded bg-black/[.05] text-[11px]">{v}</span>
    : v || <span className="text-faint">—</span>;

  return (
    <div className="relative flex-1 min-w-0 flex flex-col">
      <div className="px-4 pt-4 pb-3 flex flex-wrap items-center gap-2">
        <div className="min-w-0">
          <div className="text-[16px] font-semibold tracking-tight truncate">{mod.name}</div>
          <div className="text-[11.5px] text-muted">{rows.length} {mod.name.toLowerCase()} · sample data</div>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {pipe && (
            <div className="flex rounded-md border border-line p-0.5">
              {([["table", Table2], ["board", Columns3]] as const).map(([v, I]) => (
                <button key={v} type="button" onClick={() => setView(v)} aria-label={v === "table" ? "Table" : "Board"} aria-pressed={view === v}
                  className={clsx("size-6 grid place-items-center rounded cursor-pointer", view === v ? "bg-paper text-ink" : "text-faint hover:text-ink")}><I className="size-3.5" /></button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => setOpen("new")} className="h-7 px-2.5 rounded-md text-[12px] font-medium text-white inline-flex items-center gap-1 cursor-pointer hover:brightness-110" style={{ background: color }}>
            <Plus className="size-3.5" /> New {one}
          </button>
        </div>
      </div>
      <div className="px-4 pb-3">
        <label className="h-8 rounded-md border border-line bg-paper px-2.5 flex items-center gap-2 text-[12px] focus-within:border-brand/40 focus-within:bg-white">
          <Search className="size-3.5 text-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${mod.name.toLowerCase()}`} aria-label={`Search ${mod.name.toLowerCase()}`}
            className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-faint" />
          {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="text-faint hover:text-ink cursor-pointer"><X className="size-3.5" /></button>}
        </label>
      </div>

      {showBoard ? (
        <div className="flex-1 min-h-0 overflow-auto px-4 pb-4 flex gap-3">
          {(pipe!.options ?? []).map((stage) => {
            const inStage = shown.filter(({ r }) => r[pipe!.key] === stage);
            return (
              <div key={stage} className="w-[170px] shrink-0 rounded-lg bg-paper p-2 self-start">
                <div className="flex items-center justify-between px-1 pb-2 text-[11.5px] font-medium text-ink-2"><span className="truncate">{stage}</span><span className="text-faint">{inStage.length}</span></div>
                <div className="space-y-1.5">
                  {inStage.map(({ r, i }) => (
                    <button key={i} type="button" onClick={() => setOpen(i)} className="w-full text-left rounded-md bg-white border border-line p-2 shadow-sm hover:border-brand/40 cursor-pointer">
                      <div className="text-[12px] font-medium truncate">{r[mod.fields[0].key]}</div>
                      {valueF && <div className="text-[11px] text-muted mt-0.5">{r[valueF.key]}</div>}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto px-4 pb-4">
          <table className="w-full text-[12px] border border-line rounded-lg overflow-hidden border-separate border-spacing-0">
            <thead>
              <tr className="bg-paper text-left text-muted">
                {cols.map((f) => (
                  <th key={f.id} className={clsx("font-medium px-2.5 h-8 border-b border-line whitespace-nowrap", isFresh(f) && "bg-brand-soft/70 text-brand")}>
                    <span className="inline-flex items-center gap-1">{f.label}{f.sensitive && <Lock className="size-2.5" />}{isFresh(f) && <span className="ml-1 px-1 rounded bg-brand text-white text-[9.5px] font-semibold uppercase">New</span>}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map(({ r, i }) => (
                <tr key={i} onClick={() => setOpen(i)} className="cursor-pointer hover:bg-paper/70">
                  {cols.map((f, ci) => (
                    <td key={f.id} className={clsx("px-2.5 h-9 border-b border-line whitespace-nowrap max-w-[180px] truncate", ci === 0 ? "font-medium text-ink" : "text-ink-2", isFresh(f) && "bg-brand-soft/30")}>
                      {cell(f, r[f.key])}
                    </td>
                  ))}
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={cols.length} className="px-2.5 h-16 text-center text-muted">No {mod.name.toLowerCase()} match “{q}”.</td></tr>}
            </tbody>
          </table>
          {hidden.length > 0 && (
            <p className="mt-2 text-[11px] text-faint leading-relaxed">
              +{hidden.length} more field{hidden.length === 1 ? "" : "s"} on each {one}: <span className="text-muted">{hidden.map((f) => f.label).join(", ")}</span>. Click a row to see them.
            </p>
          )}
        </div>
      )}

      {open !== null && (
        <RecordPanel mod={mod} color={color} row={open === "new" ? undefined : rows[open]} isFresh={isFresh} onClose={() => setOpen(null)}
          onSave={(r) => { setAdded((a) => [r, ...a]); setOpen(null); setQ(""); }} />
      )}
    </div>
  );
}

/** Side panel over the preview: a record's fields, or the "New" form with every field. */
function RecordPanel({ mod, color, row, isFresh, onClose, onSave }: {
  mod: Module; color: string; row?: Row; isFresh: (f: Field) => boolean; onClose: () => void; onSave: (r: Row) => void;
}) {
  const [form, setForm] = useState<Row>(() => Object.fromEntries(mod.fields.map((f) => [f.key, f.type === "select" ? f.options?.[0] ?? "" : ""])));
  const [err, setErr] = useState<string>();
  const set = (k: string, v: string) => setForm((x) => ({ ...x, [k]: v }));
  const save = () => {
    const missing = mod.fields.find((f) => f.required && !form[f.key]?.trim());
    if (missing) return setErr(`${missing.label} is required`);
    onSave(Object.fromEntries(mod.fields.map((f) => [f.key, f.sensitive && form[f.key] ? `•••• ${form[f.key].slice(-4)}` : f.type === "checkbox" ? (form[f.key] ? "✓" : "—") : form[f.key] ?? ""])));
  };
  const input = (f: Field) => {
    const cls = "w-full h-8 rounded-md border border-line bg-white px-2 text-[12px] outline-none focus:border-brand/50";
    const v = form[f.key] ?? "";
    if (f.type === "select") return <select value={v} onChange={(e) => set(f.key, e.target.value)} className={cls}>{(f.options ?? []).map((o) => <option key={o}>{o}</option>)}</select>;
    if (f.type === "checkbox") return <input type="checkbox" checked={!!v} onChange={(e) => set(f.key, e.target.checked ? "on" : "")} className="size-4 accent-[#3355ff]" />;
    if (f.type === "longtext") return <textarea value={v} onChange={(e) => set(f.key, e.target.value)} rows={2} className={clsx(cls, "h-auto py-1.5")} />;
    const type = f.type === "date" ? "date" : f.type === "email" ? "email" : f.type === "number" || f.type === "currency" || f.type === "rating" ? "number" : "text";
    return <input type={type} value={v} onChange={(e) => set(f.key, e.target.value)} className={cls} />;
  };

  return (
    <div className="absolute inset-0 z-10 flex justify-end bg-ink/10 backdrop-blur-[1px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={row ? row[mod.fields[0].key] : `New ${mod.singular.toLowerCase()}`} className="w-full max-w-[320px] h-full bg-white border-l border-line shadow-[-12px_0_32px_-16px_rgba(15,23,42,.3)] flex flex-col animate-[fade-in_.12s_ease-out]">
        <div className="h-11 shrink-0 px-3 flex items-center gap-2 border-b border-line">
          <span className="text-[13px] font-semibold truncate">{row ? row[mod.fields[0].key] : `New ${mod.singular.toLowerCase()}`}</span>
          <button type="button" onClick={onClose} aria-label="Close" className="ml-auto size-7 grid place-items-center rounded-md text-muted hover:bg-paper cursor-pointer"><X className="size-4" /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
          {mod.fields.map((f) => (
            <div key={f.id} className={clsx(isFresh(f) && "rounded-md bg-brand-soft/40 -mx-1.5 px-1.5 py-1")}>
              <div className="flex items-center gap-1 text-[11px] font-medium text-muted mb-0.5">
                {f.label}{f.required && <span className="text-coral">*</span>}{f.sensitive && <Lock className="size-2.5" />}
                {isFresh(f) && <span className="ml-1 px-1 rounded bg-brand text-white text-[9.5px] font-semibold uppercase">New</span>}
              </div>
              {row ? <div className="text-[12.5px] text-ink min-h-5 break-words">{row[f.key] || <span className="text-faint">—</span>}</div> : input(f)}
            </div>
          ))}
        </div>
        <div className="shrink-0 p-3 border-t border-line">
          {err && <p role="alert" className="text-[11.5px] text-coral mb-2">{err}</p>}
          {row ? <p className="text-[11px] text-faint">Sample data. Your team&rsquo;s real records appear in the live CRM.</p> : (
            <>
              <button type="button" onClick={save} className="w-full h-8 rounded-md text-[12.5px] font-medium text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110" style={{ background: color }}>
                <Check className="size-3.5" /> Create {mod.singular.toLowerCase()}
              </button>
              <p className="mt-1.5 text-[11px] text-faint text-center">Preview only: nothing is saved.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
