"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { MoreHorizontal, Pencil, Blocks, ExternalLink, Trash2, Loader2, X } from "lucide-react";
import { deleteCrm, renameCrm } from "@/app/app/actions";

/** "⋯" menu on a CRM card: rename, open builder, open the live CRM, delete (owner only). */
export function CrmCardMenu({ id, name, slug, canDelete }: { id: string; name: string; slug: string; canDelete: boolean }) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  const item = "flex w-full items-center gap-2.5 h-9 px-3 rounded-lg text-[13.5px] text-ink-2 hover:bg-paper hover:text-ink cursor-pointer text-left";

  return (
    <div ref={ref} className="absolute top-3 right-3 z-10">
      <button type="button" aria-label={`Options for ${name}`} aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={clsx("size-8 grid place-items-center rounded-full bg-white/95 border border-black/[.08] shadow-[0_2px_8px_-2px_rgba(15,23,42,.2)] text-ink-2 hover:text-ink transition cursor-pointer",
          open ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100")}>
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-1.5 w-48 rounded-xl border border-black/[.08] bg-white p-1 shadow-pop">
          <button role="menuitem" className={item} onClick={() => { setOpen(false); setDialog("rename"); }}><Pencil className="size-4" /> Rename</button>
          <Link role="menuitem" href={`/build/${id}`} className={item}><Blocks className="size-4" /> Edit in builder</Link>
          <Link role="menuitem" href={`/s/${slug}`} target="_blank" className={item}><ExternalLink className="size-4" /> Open live CRM</Link>
          {canDelete && (
            <>
              <div className="my-1 h-px bg-line" />
              <button role="menuitem" className={clsx(item, "!text-coral hover:!bg-coral-soft")} onClick={() => { setOpen(false); setDialog("delete"); }}>
                <Trash2 className="size-4" /> Delete CRM
              </button>
            </>
          )}
        </div>
      )}
      {dialog === "rename" && <RenameDialog id={id} name={name} onClose={() => setDialog(null)} />}
      {dialog === "delete" && <DeleteDialog id={id} name={name} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center bg-ink/40 backdrop-blur-[2px] p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-pop">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="size-8 grid place-items-center rounded-lg text-muted hover:bg-paper cursor-pointer"><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function RenameDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await renameCrm(id, value);
      if (r?.error) return setError(r.error);
      onClose();
      router.refresh();
    });
  };
  return (
    <Dialog title="Rename CRM" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="crm-name">Name</label>
          <input id="crm-name" autoFocus value={value} maxLength={60} onChange={(e) => setValue(e.target.value)} className="field" onFocus={(e) => e.currentTarget.select()} />
          <p className="text-[12px] text-faint mt-1.5">The link stays the same.</p>
        </div>
        {error && <p role="alert" className="text-sm text-coral">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-full border border-line-strong text-sm font-medium hover:bg-paper cursor-pointer">Cancel</button>
          <button type="submit" disabled={pending || !value.trim()} className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-brand text-white text-sm font-medium hover:bg-brand-ink disabled:opacity-50 cursor-pointer">
            {pending && <Loader2 className="size-4 animate-spin" />} Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const ok = value.trim() === name;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await deleteCrm(id, value);
      if (r?.error) return setError(r.error);
      onClose();
      router.refresh();
    });
  };
  return (
    <Dialog title="Delete CRM" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-[14px] text-ink-2 leading-relaxed">
          This permanently deletes <b>{name}</b>, every record in it and its audit log. Its link stops working for your whole team. This can&rsquo;t be undone.
        </p>
        <div>
          <label className="label" htmlFor="crm-confirm">Type <span className="font-mono text-ink">{name}</span> to confirm</label>
          <input id="crm-confirm" autoFocus value={value} onChange={(e) => setValue(e.target.value)} className="field" autoComplete="off" />
        </div>
        {error && <p role="alert" className="text-sm text-coral">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-full border border-line-strong text-sm font-medium hover:bg-paper cursor-pointer">Cancel</button>
          <button type="submit" disabled={!ok || pending} className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-coral text-white text-sm font-medium hover:brightness-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Delete forever
          </button>
        </div>
      </form>
    </Dialog>
  );
}
