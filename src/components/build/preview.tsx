"use client";
import { useState } from "react";
import clsx from "clsx";
import { Columns3, Loader2, Lock, MousePointerClick, Monitor, Plus, Search, Smartphone, Sparkles, Table2 } from "lucide-react";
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
  const person = ["Users", "UserPlus", "GraduationCap", "Heart"].includes(mod.icon) || /name|contact|lead|student|patient|client|customer/.test(label);
  const company = mod.icon === "Building2" || /company|account|business|organi[sz]ation/.test(label);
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
  const [view, setView] = useState<"table" | "board">("table");
  const mod = schema?.modules.find((m) => m.id === sel) ?? schema?.modules[0];
  const pipe = mod?.pipelineField ? mod.fields.find((f) => f.key === mod.pipelineField) : undefined;
  const showBoard = view === "board" && !!pipe;
  const cols = mod ? mod.fields.filter((f) => f.showInTable !== false).slice(0, device === "mobile" ? 2 : 5) : [];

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

              {/* Module page */}
              <div className="flex-1 min-w-0 flex flex-col">
                <div className="px-4 pt-4 pb-3 flex flex-wrap items-center gap-2">
                  <div className="min-w-0">
                    <div className="text-[16px] font-semibold tracking-tight truncate">{mod.name}</div>
                    <div className="text-[11.5px] text-muted">4 {mod.name.toLowerCase()} · sample data</div>
                  </div>
                  <div className="ml-auto flex items-center gap-1.5">
                    {pipe && (
                      <div className="flex rounded-md border border-line p-0.5">
                        {([["table", Table2], ["board", Columns3]] as const).map(([v, I]) => (
                          <button key={v} type="button" onClick={() => setView(v)} aria-label={v === "table" ? "Table" : "Board"}
                            className={clsx("size-6 grid place-items-center rounded cursor-pointer", view === v ? "bg-paper text-ink" : "text-faint hover:text-ink")}><I className="size-3.5" /></button>
                        ))}
                      </div>
                    )}
                    <span className="h-7 px-2.5 rounded-md text-[12px] font-medium text-white inline-flex items-center gap-1" style={{ background: color }}>
                      <Plus className="size-3.5" /> New {mod.singular.toLowerCase()}
                    </span>
                  </div>
                </div>
                <div className="px-4 pb-3">
                  <div className="h-8 rounded-md border border-line bg-paper px-2.5 flex items-center gap-2 text-[12px] text-faint"><Search className="size-3.5" /> Search {mod.name.toLowerCase()}</div>
                </div>

                {showBoard ? (
                  <div className="flex-1 min-h-0 overflow-auto px-4 pb-4 flex gap-3">
                    {(pipe!.options ?? []).slice(0, 6).map((stage, si) => {
                      const valueF = mod.fields.find((f) => f.key === mod.valueField);
                      return (
                        <div key={stage} className="w-[170px] shrink-0 rounded-lg bg-paper p-2">
                          <div className="flex items-center justify-between px-1 pb-2 text-[11.5px] font-medium text-ink-2"><span className="truncate">{stage}</span><span className="text-faint">{si < 3 ? 1 : 0}</span></div>
                          {si < 3 && (
                            <div className="rounded-md bg-white border border-line p-2 shadow-sm">
                              <div className="text-[12px] font-medium truncate">{sample(mod, mod.fields[0], si, true)}</div>
                              {valueF && <div className="text-[11px] text-muted mt-0.5">{sample(mod, valueF, si, false)}</div>}
                            </div>
                          )}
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
                            <th key={f.id} className="font-medium px-2.5 h-8 border-b border-line whitespace-nowrap">
                              <span className="inline-flex items-center gap-1">{f.label}{f.sensitive && <Lock className="size-2.5" />}</span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[0, 1, 2, 3].map((i) => (
                          <tr key={i}>
                            {cols.map((f, ci) => {
                              const v = sample(mod, f, i, ci === 0 && f.id === mod.fields[0].id);
                              return (
                                <td key={f.id} className={clsx("px-2.5 h-9 border-b border-line last:border-b-0 whitespace-nowrap max-w-[180px] truncate", ci === 0 ? "font-medium text-ink" : "text-ink-2")}>
                                  {f.type === "select" ? <span className="px-1.5 py-0.5 rounded bg-black/[.05] text-[11px]">{v}</span> : v}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {mod.fields.length > cols.length && (
                      <p className="mt-2 text-[11px] text-faint leading-relaxed">
                        +{mod.fields.length - cols.length} more field{mod.fields.length - cols.length === 1 ? "" : "s"} on each {mod.singular.toLowerCase()}:{" "}
                        <span className="text-muted">{mod.fields.filter((f) => !cols.includes(f)).map((f) => f.label).join(", ")}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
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
