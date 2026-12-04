"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import clsx from "clsx";
import { Filter, Loader2, X } from "lucide-react";

export interface FilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  value?: string;
}

/** One dropdown per filterable field. Changing one updates the URL (and resets to page 1). */
export function FilterBar({ href, params, filters }: { href: string; params: Record<string, string>; filters: FilterDef[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!filters.length) return null;
  const active = filters.filter((f) => f.value);

  const go = (change: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...params, ...change, page: undefined })) if (v) p.set(k, v);
    const s = p.toString();
    start(() => router.push(s ? `${href}?${s}` : href));
  };

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted mr-1">
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Filter className="size-3.5" />} Filter
      </span>
      {filters.map((f) => (
        <label key={f.key} className={clsx("relative inline-flex items-center h-8 rounded-full border text-[13px] transition",
          f.value ? "border-[var(--crm,#3355ff)] bg-white text-ink font-medium" : "border-line-strong bg-white text-ink-2 hover:bg-paper")}>
          <span className="pl-3 pr-1 text-muted font-normal">{f.label}:</span>
          <select value={f.value ?? ""} onChange={(e) => go({ [`f_${f.key}`]: e.target.value || undefined })}
            aria-label={`Filter by ${f.label}`}
            className="appearance-none bg-transparent pr-3 h-full cursor-pointer focus:outline-none max-w-[180px] truncate">
            <option value="">Any</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      ))}
      {active.length > 0 && (
        <button type="button" onClick={() => go(Object.fromEntries(active.map((f) => [`f_${f.key}`, undefined])))}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-[13px] text-muted hover:text-ink hover:bg-black/[.04] cursor-pointer">
          <X className="size-3.5" /> Clear filters
        </button>
      )}
    </div>
  );
}
