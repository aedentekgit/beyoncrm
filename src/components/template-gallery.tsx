"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import clsx from "clsx";
import { ArrowRight, Loader2 } from "lucide-react";
import type { CrmSchema } from "@/lib/types";
import { CrmThumb } from "./crm-thumb";
import { Icon } from "./icon";
import { createFromTemplate } from "@/app/app/actions";

export interface GalleryTemplate {
  id: string; name: string; color: string; icon: string; audience: string; category: string; schema: CrmSchema;
}

export function TemplateGallery({ templates }: { templates: GalleryTemplate[] }) {
  const cats = Array.from(new Set(templates.map((t) => t.category)));
  const [cat, setCat] = useState<string | null>(null);
  const shown = cat ? templates.filter((t) => t.category === cat) : templates;

  return (
    <>
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1 [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4 sm:flex-wrap">
        <Chip active={cat === null} onClick={() => setCat(null)} label="All" count={templates.length} />
        {cats.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)} label={c} count={templates.filter((t) => t.category === c).length} />)}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {shown.map((t) => (
          <form key={t.id} action={createFromTemplate} className="group">
            <input type="hidden" name="template" value={t.id} />
            <CardButton>
              <div className="relative aspect-[16/10] rounded-[13px] overflow-hidden ring-1 ring-inset ring-black/[.04]">
                <CrmThumb name={t.name} color={t.color} schema={t.schema} />
                <PendingVeil />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/45 via-slate-900/0 to-transparent opacity-0 group-hover:opacity-100 transition duration-300" />
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 translate-y-2 opacity-0 group-hover:opacity-100 group-hover:translate-y-0 transition duration-300 inline-flex items-center gap-1.5 h-8 px-4 rounded-full bg-white text-[13px] font-medium text-ink shadow-pop whitespace-nowrap">
                  Use template <ArrowRight className="size-3.5" />
                </span>
              </div>
              <div className="flex items-center gap-3 px-2.5 pt-3 pb-2">
                <span className="size-9 shrink-0 rounded-[10px] grid place-items-center" style={{ background: `${t.color}14`, color: t.color, boxShadow: `inset 0 0 0 1px ${t.color}26` }}>
                  <Icon name={t.icon} className="size-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold tracking-tight text-[14.5px] text-ink truncate">{t.name}</div>
                  <div className="text-[12.5px] text-muted truncate">{t.audience}</div>
                </div>
                <ArrowRight className="size-4 text-faint shrink-0 -translate-x-1 opacity-0 group-hover:opacity-100 group-hover:translate-x-0 transition duration-300" />
              </div>
            </CardButton>
          </form>
        ))}
      </div>
    </>
  );
}

function Chip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={clsx("shrink-0 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border text-[13px] font-medium transition cursor-pointer",
        active ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-ink-2 hover:bg-paper")}>
      {label} <span className={active ? "text-white/60" : "text-faint"}>{count}</span>
    </button>
  );
}

/** Submit button for a template card; disabled while the CRM is being created so it can't be made twice. */
function CardButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} aria-busy={pending}
      className="w-full text-left rounded-[18px] border border-black/[.07] bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,.04)] hover:shadow-[0_20px_40px_-20px_rgba(15,23,42,.3)] hover:border-black/[.1] hover:-translate-y-0.5 transition duration-300 cursor-pointer disabled:cursor-wait disabled:hover:translate-y-0">
      {children}
    </button>
  );
}

function PendingVeil() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-white/70 backdrop-blur-[2px]">
      <span className="inline-flex items-center gap-2 h-8 px-3.5 rounded-full bg-white text-[13px] font-medium shadow-pop"><Loader2 className="size-3.5 animate-spin" /> Creating…</span>
    </div>
  );
}
