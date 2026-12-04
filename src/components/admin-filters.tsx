"use client";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import clsx from "clsx";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";

export type FilterField =
  | { kind: "select"; name: string; label: string; options: { value: string; label: string }[] }
  | { kind: "dates"; from: string; to: string; label: string };

/**
 * One filter bar for every admin list: search, dropdown filters, a date range and sort.
 * Dropdowns and dates apply as soon as they change; search applies on Enter or the button.
 * Everything lives in the URL, so a filtered list can be bookmarked or shared, and paging resets.
 */
export function AdminFilters({ path, values, search, fields, sort }: {
  path: string;
  values: Record<string, string | undefined>;
  search: string;
  fields: FilterField[];
  sort?: { value: string; label: string }[];
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();

  const apply = () => {
    const fd = new FormData(form.current!);
    const p = new URLSearchParams();
    for (const [k, v] of fd.entries()) if (typeof v === "string" && v.trim()) p.set(k, v.trim());
    if (values.size) p.set("size", values.size);
    const s = p.toString();
    start(() => router.push(s ? `${path}?${s}` : path));
  };

  const keys = fields.flatMap((f) => (f.kind === "select" ? [f.name] : [f.from, f.to]));
  const active = keys.filter((k) => values[k]).length + (values.q ? 1 : 0);
  const control = "h-10 rounded-[10px] border border-[#d6dbe6] bg-white px-3 text-[14px] text-[#1f2a44] focus:outline-none focus:border-[#3355ff] focus:ring-4 focus:ring-[#3355ff]/12";

  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); apply(); }}
      onChange={(e) => {
        // Dropdowns and dates apply at once; the search box waits for Enter or the button.
        const t = e.target as unknown as HTMLInputElement;
        if (t.tagName !== "INPUT" || t.type === "date") apply();
      }}
      className="mb-4 rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] p-3 sm:p-4">
      <div className="flex flex-wrap items-end gap-2.5">
        <label className="relative flex-1 min-w-[240px]">
          <span className="sr-only">Search</span>
          <Search className="size-4 absolute left-3 top-3 text-[#8a93a8]" />
          <input name="q" type="search" defaultValue={values.q} placeholder={search} className={clsx(control, "w-full pl-9")} />
        </label>
        {fields.map((f) => f.kind === "select" ? (
          <label key={f.name} className="flex flex-col gap-1">
            <span className="text-[12px] text-[#5b647a] px-0.5">{f.label}</span>
            <select name={f.name} defaultValue={values[f.name] ?? ""} className={clsx(control, "pr-8 min-w-[140px]", values[f.name] && "border-[#3355ff] bg-[#f5f7ff]")}>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        ) : (
          <fieldset key={f.from} className="flex flex-col gap-1">
            <legend className="text-[12px] text-[#5b647a] px-0.5 mb-1">{f.label}</legend>
            <div className="flex items-center gap-1.5">
              <input type="date" name={f.from} defaultValue={values[f.from]} aria-label={`${f.label} from`} className={clsx(control, "w-[150px]", values[f.from] && "border-[#3355ff] bg-[#f5f7ff]")} />
              <span className="text-[#8a93a8] text-sm">to</span>
              <input type="date" name={f.to} defaultValue={values[f.to]} aria-label={`${f.label} to`} className={clsx(control, "w-[150px]", values[f.to] && "border-[#3355ff] bg-[#f5f7ff]")} />
            </div>
          </fieldset>
        ))}
        {sort && (
          <label className="flex flex-col gap-1">
            <span className="text-[12px] text-[#5b647a] px-0.5">Sort by</span>
            <select name="sort" defaultValue={values.sort ?? sort[0].value} className={clsx(control, "pr-8 min-w-[150px]")}>
              {sort.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        )}
        <div className="flex items-center gap-2">
          <button className="h-10 px-4 rounded-[10px] bg-[#0f1730] text-white text-[14px] font-medium hover:bg-[#1c2850] cursor-pointer inline-flex items-center gap-2">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Search
          </button>
          {active > 0 && (
            <button type="button" onClick={() => start(() => router.push(values.size ? `${path}?size=${values.size}` : path))}
              className="h-10 px-3 rounded-[10px] text-[14px] text-[#5b647a] hover:bg-[#eef1f6] hover:text-[#0f1730] inline-flex items-center gap-1.5 cursor-pointer">
              <X className="size-4" /> Clear {active > 1 ? `${active} filters` : "filter"}
            </button>
          )}
        </div>
      </div>
      {active > 0 && (
        <div className="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-[#3355ff]">
          <SlidersHorizontal className="size-3.5" /> {active} filter{active === 1 ? "" : "s"} on
        </div>
      )}
    </form>
  );
}
