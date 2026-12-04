import Link from "next/link";
import clsx from "clsx";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle } from "lucide-react";
import { canSee, crmLocale, liveSchema, listRecords, recordTitle } from "@/lib/crm";
import { todayIn } from "@/lib/format";
import { read } from "@/lib/db";
import { runtimeAccess } from "@/lib/runtime";
import { monthGrid, shiftMonth, validMonth } from "@/lib/reports-core";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";

export const metadata = { title: "Calendar" };

type Item = { key: string; day: string; label: string; sub: string; href: string; kind: "task" | "date"; done?: boolean; overdue?: boolean };

export default async function Calendar({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ month?: string; mine?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const a = await runtimeAccess(slug, "/calendar");
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, role, user } = a;
  const loc = crmLocale(crm);
  const today = todayIn(loc.timeZone);
  const month = validMonth(sp.month) ?? today.slice(0, 7);
  const mine = sp.mine === "1";
  const me = user.email.toLowerCase();
  const weeks = monthGrid(month);
  const from = weeks[0][0], to = weeks[weeks.length - 1][6];
  const mods = liveSchema(crm).modules;
  const items: Item[] = [];

  // Tasks with a due date.
  for (const t of read().activities[crm.id] ?? []) {
    if (t.kind !== "task" || !t.due || t.due < from || t.due > to || (mine && t.assignee !== me)) continue;
    const m = mods.find((x) => x.key === t.module);
    const r = m && listRecords(crm.id, m.key).find((x) => x.id === t.recordId);
    if (!m || !r) continue;
    items.push({ key: t.id, day: t.due, label: t.body, sub: recordTitle(crm, m, r), href: `${base}/m/${m.key}/${r.id}`, kind: "task", done: t.done, overdue: !t.done && t.due < today });
  }
  // Records with dates (e.g. "Expected close"), only fields this person may see and that aren't encrypted.
  for (const m of mods) {
    const dateFields = m.fields.filter((f) => f.type === "date" && !f.sensitive && canSee(f, role));
    if (!dateFields.length) continue;
    for (const r of listRecords(crm.id, m.key)) {
      if (mine && (r.owner ?? r.createdBy).toLowerCase() !== me) continue;
      for (const f of dateFields) {
        const v = r.data[f.key];
        if (typeof v !== "string" || v < from || v > to) continue;
        items.push({ key: `${r.id}-${f.key}`, day: v.slice(0, 10), label: recordTitle(crm, m, r), sub: f.label, href: `${base}/m/${m.key}/${r.id}`, kind: "date" });
      }
    }
  }
  const byDay = new Map<string, Item[]>();
  for (const it of items) byDay.set(it.day, [...(byDay.get(it.day) ?? []), it]);
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" });
  const q = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ month, mine: mine ? "1" : undefined, ...o })) if (v) p.set(k, v);
    return `${base}/calendar?${p}`;
  };
  const inMonth = items.filter((i) => i.day.startsWith(month));

  return (
    <RuntimeShell a={a} active="__calendar">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
        <div className="eyebrow">Calendar</div>
        <div className="flex flex-wrap items-center gap-3 mt-2 mb-6">
          <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{title}</h1>
          <div className="flex items-center gap-1">
            <Link href={q({ month: shiftMonth(month, -1) })} aria-label="Previous month" className="size-9 grid place-items-center rounded-lg border border-line-strong bg-white hover:bg-paper"><ChevronLeft className="size-4" /></Link>
            <Link href={q({ month: shiftMonth(month, 1) })} aria-label="Next month" className="size-9 grid place-items-center rounded-lg border border-line-strong bg-white hover:bg-paper"><ChevronRight className="size-4" /></Link>
            {month !== today.slice(0, 7) && <Link href={q({ month: today.slice(0, 7) })} className="h-9 px-3 rounded-lg border border-line-strong bg-white text-sm grid place-items-center hover:bg-paper">Today</Link>}
          </div>
          <div className="ml-auto flex rounded-[10px] border border-line-strong bg-white p-0.5 text-[13px]">
            <Link href={q({ mine: undefined })} className={clsx("h-8 px-3 rounded-lg grid place-items-center", !mine ? "bg-ink text-white" : "text-muted")}>Everyone</Link>
            <Link href={q({ mine: "1" })} className={clsx("h-8 px-3 rounded-lg grid place-items-center", mine ? "bg-ink text-white" : "text-muted")}>Mine</Link>
          </div>
        </div>

        {/* Month grid (tablet and up) */}
        <div className="max-md:hidden card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-paper text-[12px] font-medium text-muted">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="px-2.5 py-2">{d}</div>)}
          </div>
          {weeks.map((w) => (
            <div key={w[0]} className="grid grid-cols-7 border-b border-line last:border-0">
              {w.map((day) => {
                const list = byDay.get(day) ?? [];
                const out = !day.startsWith(month);
                return (
                  <div key={day} className={clsx("min-h-28 p-1.5 border-r border-line last:border-0", out && "bg-paper/60")}>
                    <div className={clsx("text-[12px] mb-1 px-1 tabular-nums", day === today ? "inline-grid place-items-center size-6 rounded-full text-white font-semibold" : out ? "text-faint" : "text-ink-2")}
                      style={day === today ? { background: crm.color } : undefined}>{Number(day.slice(8))}</div>
                    <ul className="space-y-0.5">
                      {list.slice(0, 4).map((it) => (
                        <li key={it.key}>
                          <Link href={it.href} title={`${it.label} · ${it.sub}`}
                            className={clsx("block truncate rounded px-1.5 py-0.5 text-[11.5px] leading-snug",
                              it.kind === "date" ? "bg-[color-mix(in_srgb,var(--crm)_10%,white)] text-ink-2" : it.done ? "text-faint line-through" : it.overdue ? "bg-coral-soft text-coral" : "bg-paper text-ink-2 border border-line")}>
                            {it.label}
                          </Link>
                        </li>
                      ))}
                      {list.length > 4 && <li className="text-[11px] text-muted px-1.5">+{list.length - 4} more</li>}
                    </ul>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Agenda (phones) */}
        <div className="md:hidden">
          {inMonth.length === 0 ? <p className="card p-6 text-sm text-muted text-center"><CalendarDays className="size-5 mx-auto mb-2" />Nothing scheduled this month.</p> : (
            <ul className="card divide-y divide-line">
              {inMonth.sort((x, y) => x.day.localeCompare(y.day)).map((it) => (
                <li key={it.key}>
                  <Link href={it.href} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-10 text-center shrink-0"><span className="block text-[11px] text-muted uppercase">{new Date(`${it.day}T00:00:00Z`).toLocaleString("en", { weekday: "short", timeZone: "UTC" })}</span><span className="text-[17px] font-semibold tabular-nums">{Number(it.day.slice(8))}</span></span>
                    {it.kind === "task" ? (it.done ? <CheckCircle2 className="size-4 text-mint shrink-0" /> : <Circle className={clsx("size-4 shrink-0", it.overdue ? "text-coral" : "text-faint")} />) : <CalendarDays className="size-4 shrink-0" style={{ color: crm.color }} />}
                    <span className="min-w-0"><span className={clsx("block text-sm truncate", it.done && "line-through text-faint")}>{it.label}</span><span className="block text-[12px] text-muted truncate">{it.sub}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-3 text-[12.5px] text-muted flex flex-wrap gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-paper border border-line" /> Task</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-coral-soft" /> Overdue task</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: `color-mix(in srgb, ${crm.color} 18%, white)` }} /> Record date</span>
        </p>
      </div>
    </RuntimeShell>
  );
}
