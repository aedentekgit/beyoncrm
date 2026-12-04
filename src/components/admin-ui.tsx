import Link from "next/link";
import clsx from "clsx";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";

export function AdminHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-[.1em] text-[#3355ff]">{eyebrow}</div>}
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0f1730]">{title}</h1>
        {description && <p className="text-[14.5px] leading-relaxed text-[#5b647a] mt-2 max-w-[720px]">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

/** A white working surface. Sections inside it are separated by hairlines, not more boxes. */
export function Panel({ title, action, children, className, flush }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={clsx("rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)]", className)}>
      {title && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <h2 className="text-[14.5px] font-semibold text-[#0f1730]">{title}</h2>
          {action}
        </div>
      )}
      <div className={flush ? "" : "px-5 pb-5"}>{children}</div>
    </section>
  );
}

export interface Metric { label: string; value: ReactNode; detail?: ReactNode; href?: string }

/** Several headline numbers in one band, split by hairlines. Each can link to its page. */
export function MetricBand({ metrics }: { metrics: Metric[] }) {
  return (
    // The 1px gaps over a hairline-coloured background draw the dividers at every breakpoint.
    <div className="rounded-2xl overflow-hidden border border-[#e3e7ef] bg-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] grid grid-cols-2 lg:grid-cols-4 gap-px [&>*]:bg-white">
      {metrics.map((m) => {
        const body = (
          <>
            <div className="text-[13px] text-[#5b647a]">{m.label}</div>
            <div className="mt-2 text-[30px] leading-none font-semibold tracking-[-0.03em] tabular-nums text-[#0f1730]">{m.value}</div>
            {m.detail && <div className="mt-2.5 text-[12.5px] text-[#7a8399] leading-snug">{m.detail}</div>}
          </>
        );
        return m.href
          ? <Link key={m.label} href={m.href} className="block p-5 hover:!bg-[#f7f8fb] transition-colors focus-visible:outline-2 focus-visible:outline-[#3355ff] focus-visible:-outline-offset-2">{body}</Link>
          : <div key={m.label} className="p-5">{body}</div>;
      })}
    </div>
  );
}

/** Kept for pages that show a small set of standalone numbers (System, a CRM's page). */
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] p-5">
      <div className="text-[13px] text-[#5b647a]">{label}</div>
      <div className="text-[26px] leading-none font-semibold tracking-[-0.03em] mt-2 tabular-nums text-[#0f1730]">{value}</div>
      {hint && <div className="text-[12.5px] text-[#7a8399] mt-2.5">{hint}</div>}
    </div>
  );
}

export const PAGE_SIZES = [25, 50, 100] as const;

/** True when a moment falls between two YYYY-MM-DD dates (either may be empty), in the given time zone. */
export function inDateRange(iso: string, from: string | undefined, to: string | undefined, timeZone: string) {
  if (!from && !to) return true;
  const day = formatDate(iso, { dateFormat: "ymd", timeZone });
  return (!from || day >= from) && (!to || day <= to);
}

/** "View all" still stops here, so a huge list can't freeze the browser. */
export const VIEW_ALL_LIMIT = 5000;

/** Reads ?page and ?size (25, 50, 100 or "all") and returns the slice to show. */
export function paginate<T>(items: T[], sp: { page?: string; size?: string }) {
  const all = sp.size === "all";
  const size = all ? Math.max(1, Math.min(items.length, VIEW_ALL_LIMIT)) : (PAGE_SIZES as readonly number[]).includes(Number(sp.size)) ? Number(sp.size) : 25;
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(Math.max(1, Number(sp.page) || 1), pages);
  return { rows: items.slice((page - 1) * size, page * size), page, pages, size, total: items.length };
}

/** Pages 1 … 4 5 [6] 7 8 … 20: the first, last, and two either side of the current one. */
function pageList(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 2, page - 1, page, page + 1, page + 2].filter((p) => p >= 1 && p <= pages));
  const out: (number | "…")[] = [];
  let last = 0;
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - last > 1) out.push("…");
    out.push(p);
    last = p;
  }
  return out;
}

/**
 * The footer of an admin table: "1–25 of 312", page numbers, and rows per page. Every link keeps
 * the current search and filters.
 */
export function Pagination({ path, params, page, pages, size, total, noun }: {
  path: string; params: Record<string, string | undefined>; page: number; pages: number; size: number; total: number; noun: string;
}) {
  const href = (change: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...params, ...change })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `${path}?${s}` : path;
  };
  const viewAll = params.size === "all";
  const from = total ? (page - 1) * size + 1 : 0;
  const to = Math.min(page * size, total);
  const btn = "h-9 min-w-9 px-2.5 rounded-lg grid place-items-center text-[13.5px] tabular-nums border";
  const on = "border-[#d6dbe6] bg-white text-[#1f2a44] hover:bg-[#eef1f6]";
  const off = "border-[#eef1f6] text-[#c2c8d4] cursor-not-allowed";
  // First / previous / next / last are always shown, greyed out when they'd go nowhere.
  const step = (to: number, label: string, glyph: string, enabled: boolean) => enabled
    ? <Link href={href({ page: to === 1 ? undefined : String(to) })} className={clsx(btn, on)} aria-label={label} title={label}>{glyph}</Link>
    : <span className={clsx(btn, off)} aria-hidden title={label}>{glyph}</span>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-3.5 border-t border-[#eef1f6] bg-[#fbfcfd]">
      <div className="text-[13px] text-[#5b647a] tabular-nums">
        {total ? <>Showing <b className="font-medium text-[#1f2a44]">{from.toLocaleString()}–{to.toLocaleString()}</b> of <b className="font-medium text-[#1f2a44]">{total.toLocaleString()}</b> {noun}</> : <>No {noun}</>}
      </div>
      <nav aria-label="Pages" className="flex items-center gap-1">
        {step(1, "First page", "«", page > 1)}
        {step(page - 1, "Previous page", "‹", page > 1)}
        {pageList(page, pages).map((p, i) => p === "…"
          ? <span key={`gap${i}`} className="h-9 min-w-9 grid place-items-center text-[#8a93a8]">…</span>
          : <Link key={p} href={href({ page: p === 1 ? undefined : String(p) })} aria-current={p === page ? "page" : undefined}
              className={clsx(btn, p === page ? "bg-[#0f1730] border-[#0f1730] text-white font-medium" : on)}>{p}</Link>)}
        {step(page + 1, "Next page", "›", page < pages)}
        {step(pages, "Last page", "»", page < pages)}
        <span className="ml-2 text-[13px] text-[#5b647a] tabular-nums whitespace-nowrap">Page {page} of {pages}</span>
      </nav>
      <div className="flex items-center gap-1 text-[13px] text-[#5b647a]">
        Rows per page
        {[...PAGE_SIZES.map(String), "all"].map((s) => {
          const current = (viewAll ? "all" : String(size)) === s;
          return (
            <Link key={s} href={href({ size: s === "25" ? undefined : s, page: undefined })} aria-current={current ? "true" : undefined}
              title={s === "all" ? `Show every ${noun.replace(/s$/, "")} on one page${total > VIEW_ALL_LIMIT ? ` (up to ${VIEW_ALL_LIMIT.toLocaleString()})` : ""}` : undefined}
              className={clsx("h-8 px-2 rounded-md grid place-items-center tabular-nums", current ? "bg-[#e8ecff] text-[#2a3fb8] font-medium" : "hover:bg-[#eef1f6]")}>
              {s === "all" ? "View all" : s}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** Small icon buttons in table rows (view, suspend, delete…). */
export const iconBtn = "size-8 grid place-items-center rounded-lg text-[#6b7489] hover:bg-[#eef1f6] hover:text-[#0f1730] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#3355ff]";

/** A status tag in a table. Colour goes with a word, never alone. */
export function Chip({ tone, children }: { tone: "green" | "red" | "amber" | "blue" | "grey"; children: ReactNode }) {
  const map = { green: "bg-[#e7f6ef] text-[#0f6b4e]", red: "bg-[#fdecea] text-[#b3261e]", amber: "bg-[#fff4dc] text-[#8a5a00]", blue: "bg-[#e8ecff] text-[#2a3fb8]", grey: "bg-[#f0f2f6] text-[#5b647a]" };
  return <span className={clsx("inline-flex items-center h-6 px-2 rounded-md text-[12px] font-medium whitespace-nowrap", map[tone])}>{children}</span>;
}
