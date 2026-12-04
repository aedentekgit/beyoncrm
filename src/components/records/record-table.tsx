"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Loader2, Trash2, X } from "lucide-react";
import { confirmDialog } from "../confirm-dialog";

export interface Column { key: string; label: string; sortHref?: string; sorted?: "asc" | "desc"; mono?: boolean }
export interface Row { id: string; href: string; cells: string[] }
export interface BulkField { key: string; label: string; type: "select" | "checkbox"; options: string[]; required?: boolean }
type R = { error?: string; ok?: string } | undefined;

/**
 * The table view of a module. Column headers sort; with edit rights, rows can be selected for
 * bulk delete or for setting a choice / yes-no field on all of them at once.
 */
export function RecordTable({ columns, rows, editable, bulkFields, onDelete, onSet, noun }: {
  columns: Column[];
  rows: Row[];
  editable: boolean;
  bulkFields: BulkField[];
  onDelete: (ids: string[]) => Promise<R>;
  onSet: (ids: string[], key: string, value: string) => Promise<R>;
  noun: { one: string; many: string };
}) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<R>();
  const [pending, start] = useTransition();
  const [fieldKey, setFieldKey] = useState(bulkFields[0]?.key ?? "");
  const field = bulkFields.find((f) => f.key === fieldKey);
  const values = field ? (field.type === "checkbox" ? ["yes", "no"] : field.options) : [];
  const [value, setValue] = useState("");
  const ids = useMemo(() => rows.map((r) => r.id), [rows]);

  // Rows change after a bulk action or a page/filter change: forget selections that are gone.
  useEffect(() => setSel((s) => new Set([...s].filter((x) => ids.includes(x)))), [ids]);
  useEffect(() => setValue(values[0] ?? ""), [fieldKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = rows.length > 0 && sel.size === rows.length;
  const toggle = (rid: string) => setSel((s) => { const n = new Set(s); if (n.has(rid)) n.delete(rid); else n.add(rid); return n; });
  const run = (fn: () => Promise<R>) => start(async () => { const r = await fn(); setMsg(r); if (r?.ok) setSel(new Set()); });

  return (
    <div className="space-y-3">
      {editable && sel.size > 0 && (
        <div className="sticky top-2 z-20 card px-3 py-2 flex flex-wrap items-center gap-2 text-[13.5px] shadow-pop">
          <span className="font-medium px-1">{sel.size} selected</span>
          <button type="button" onClick={() => setSel(new Set())} className="inline-flex items-center gap-1 h-8 px-2 rounded-lg text-muted hover:bg-black/[.04] cursor-pointer"><X className="size-3.5" /> Clear</button>
          <span className="w-px h-5 bg-line mx-1" />
          {bulkFields.length > 0 && (
            <>
              <span className="text-muted">Set</span>
              <select value={fieldKey} onChange={(e) => setFieldKey(e.target.value)} aria-label="Field to change" className="field !h-8 !w-auto !text-[13px]">
                {bulkFields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
              <span className="text-muted">to</span>
              <select value={value} onChange={(e) => setValue(e.target.value)} aria-label="New value" className="field !h-8 !w-auto !text-[13px] max-w-[180px]">
                {field?.type === "select" && !field.required && <option value="">— (empty)</option>}
                {values.map((v) => <option key={v} value={v}>{field?.type === "checkbox" ? (v === "yes" ? "Yes" : "No") : v}</option>)}
              </select>
              <button type="button" disabled={pending} onClick={() => run(() => onSet([...sel], fieldKey, value))}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg font-medium text-white bg-[var(--crm,#0b0d12)] hover:brightness-95 disabled:opacity-50 cursor-pointer">
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Apply
              </button>
              <span className="w-px h-5 bg-line mx-1" />
            </>
          )}
          <button type="button" disabled={pending}
            onClick={async () => {
              const ids = [...sel];
              const ok = await confirmDialog({
                title: `Delete ${ids.length} ${ids.length === 1 ? noun.one : noun.many}?`,
                body: "Their notes, tasks and files are deleted too, for the whole team. This can't be undone.",
                confirmLabel: `Delete ${ids.length}`,
              });
              if (ok) run(() => onDelete(ids));
            }}
            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg font-medium text-coral hover:bg-coral-soft disabled:opacity-50 cursor-pointer">
            <Trash2 className="size-3.5" /> Delete
          </button>
        </div>
      )}
      {msg && (
        <p role={msg.error ? "alert" : "status"} className={clsx("text-sm", msg.error ? "text-coral" : "text-mint")}>{msg.error ?? msg.ok}</p>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full text-[14px]">
          <thead className="bg-paper text-left text-[12px] text-muted">
            <tr>
              {editable && (
                <th className="w-10 pl-4 py-2.5">
                  <input type="checkbox" aria-label="Select all on this page" checked={all} onChange={() => setSel(all ? new Set() : new Set(ids))}
                    ref={(el) => { if (el) el.indeterminate = sel.size > 0 && !all; }} className="size-4 align-middle accent-[var(--crm,#3355ff)] cursor-pointer" />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className="px-4 py-2.5 font-medium whitespace-nowrap" aria-sort={c.sorted === "asc" ? "ascending" : c.sorted === "desc" ? "descending" : undefined}>
                  {c.sortHref ? (
                    <Link href={c.sortHref} className={clsx("group inline-flex items-center gap-1 hover:text-ink", c.sorted && "text-ink")}>
                      {c.label}
                      {c.sorted === "asc" ? <ArrowUp className="size-3" /> : c.sorted === "desc" ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-0 group-hover:opacity-60" />}
                    </Link>
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={clsx("border-t border-line hover:bg-paper/60", sel.has(r.id) && "bg-brand-soft/40")}>
                {editable && (
                  <td className="pl-4 py-3 w-10">
                    <input type="checkbox" aria-label="Select row" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-4 align-middle accent-[var(--crm,#3355ff)] cursor-pointer" />
                  </td>
                )}
                {r.cells.map((cell, i) => (
                  <td key={columns[i].key} className="px-4 py-3 whitespace-nowrap max-w-[260px] truncate">
                    {i === 0 ? <Link href={r.href} className="font-medium hover:underline">{cell || "Untitled"}</Link>
                      : <span className={columns[i].mono ? "font-mono text-[13px] text-muted" : "text-ink-2"}>{cell}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
