"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Loader2, Trash2, Users } from "lucide-react";
import clsx from "clsx";
import { confirmDialog } from "../confirm-dialog";

export interface ViewItem { id: string; name: string; query: string; shared: boolean; canDelete: boolean }
type S = { error?: string; ok?: string } | undefined;

/**
 * Saved views for a module: pick one to apply its search, filters, sort and board/table choice;
 * save the current combination under a name; delete one you made (admins can delete shared ones).
 */
export function ViewsMenu({ href, views, current, canShare, save, remove }: {
  href: string;
  views: ViewItem[];
  /** The current list's view query (see viewQuery in lib/records). */
  current: string;
  canShare: boolean;
  save: (s: S, fd: FormData) => Promise<S>;
  remove: (viewId: string) => Promise<void>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const [state, run, pending] = useActionState(save, undefined);
  const box = useRef<HTMLDivElement>(null);
  const active = views.find((v) => v.query === current);

  useEffect(() => { if (state?.ok) setOpen(false); }, [state]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  return (
    <div ref={box} className="relative flex items-center gap-1">
      <label className="relative inline-flex items-center h-10 rounded-[10px] border border-line-strong bg-white text-[13.5px] hover:bg-paper">
        <Bookmark className={clsx("size-4 ml-3 shrink-0", active ? "text-[var(--crm,#3355ff)]" : "text-faint")} />
        <select aria-label="Saved views" value={active?.id ?? ""} disabled={busy}
          onChange={(e) => {
            const v = views.find((x) => x.id === e.target.value);
            start(() => router.push(v?.query ? `${href}?${v.query}` : href));
          }}
          className="appearance-none bg-transparent pl-2 pr-3 h-full cursor-pointer focus:outline-none max-w-[200px] truncate">
          <option value="">{views.length ? "All records" : "No saved views"}</option>
          {views.map((v) => <option key={v.id} value={v.id}>{v.shared ? "👥 " : ""}{v.name}</option>)}
        </select>
      </label>
      {active?.canDelete && (
        <button type="button" title={`Delete view “${active.name}”`} aria-label={`Delete view ${active.name}`} disabled={busy}
          onClick={async () => {
            const view = active;
            const ok = await confirmDialog({
              title: `Delete the view “${view.name}”?`,
              body: view.shared ? "It's shared, so it disappears for the whole team. The records themselves aren't touched." : "Only the saved search and filters go. The records themselves aren't touched.",
              confirmLabel: "Delete view",
            });
            if (ok) start(async () => { await remove(view.id); router.push(href); });
          }}
          className="size-10 grid place-items-center rounded-[10px] text-faint hover:text-coral hover:bg-coral-soft cursor-pointer">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
        </button>
      )}
      {!active && current && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
          className="h-10 px-3 rounded-[10px] text-[13.5px] font-medium text-ink-2 hover:bg-black/[.04] cursor-pointer whitespace-nowrap">
          Save view
        </button>
      )}
      {open && (
        <form action={run} className="absolute right-0 top-12 z-30 w-72 card p-4 shadow-pop space-y-3">
          <input type="hidden" name="query" value={current} />
          <div>
            <label className="label" htmlFor="view-name">View name</label>
            <input id="view-name" name="name" autoFocus required maxLength={40} placeholder="e.g. Hot leads this month" className="field" />
          </div>
          {canShare && (
            <label className="flex items-center gap-2 text-[13px] text-ink-2 cursor-pointer">
              <input type="checkbox" name="shared" className="size-4 accent-[var(--crm,#3355ff)]" />
              <Users className="size-3.5 text-muted" /> Share with the whole team
            </label>
          )}
          {state?.error && <p role="alert" className="text-[13px] text-coral">{state.error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-lg text-sm text-ink-2 hover:bg-black/[.04] cursor-pointer">Cancel</button>
            <button type="submit" disabled={pending} className="h-9 px-4 rounded-lg text-sm font-medium text-white bg-[var(--crm,#0b0d12)] hover:brightness-95 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5">
              {pending && <Loader2 className="size-3.5 animate-spin" />} Save
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
