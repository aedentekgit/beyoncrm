import Link from "next/link";
import clsx from "clsx";
import { CalendarClock } from "lucide-react";
import { canSee, crmLocale, liveSchema, listRecords, money, recordTitle } from "@/lib/crm";
import { formatDate, formatDayShort, todayIn } from "@/lib/format";
import { read } from "@/lib/db";
import { runtimeAccess } from "@/lib/runtime";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { Icon } from "@/components/icon";

export default async function RuntimeHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await runtimeAccess(slug, "/");
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, user, role } = a;
  const mods = liveSchema(crm).modules;
  // The pipeline chart only uses a stage (and value) field this person is allowed to see.
  const pipe = mods.find((m) => m.fields.some((f) => f.key === m.pipelineField && canSee(f, role)));
  const pipeField = pipe?.fields.find((f) => f.key === pipe.pipelineField);
  const valueKey = pipe?.fields.find((f) => f.key === pipe.valueField && canSee(f, role))?.key;
  const pipeRecs = pipe ? listRecords(crm.id, pipe.key) : [];
  const recent = mods.flatMap((m) => listRecords(crm.id, m.key).map((r) => ({ m, r }))).sort((x, y) => y.r.updatedAt.localeCompare(x.r.updatedAt)).slice(0, 8);

  // Open tasks assigned to me, soonest first.
  const me = user.email.toLowerCase();
  const loc = crmLocale(crm);
  const today = todayIn(loc.timeZone);
  const tasks = (read().activities[crm.id] ?? [])
    .filter((t) => t.kind === "task" && !t.done && t.assignee === me)
    .sort((x, y) => (x.due ?? "9999").localeCompare(y.due ?? "9999"))
    .flatMap((t) => {
      const m = mods.find((x) => x.key === t.module);
      const r = m && listRecords(crm.id, m.key).find((x) => x.id === t.recordId);
      return m && r ? [{ t, m, r }] : [];
    });

  return (
    <RuntimeShell a={a}>
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
        <div className="eyebrow">Dashboard</div>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] mt-2">Hello, {user.name.split(" ")[0]}</h1>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {mods.map((m) => (
            <Link key={m.key} href={`${base}/m/${m.key}`} className="card p-5 hover:shadow-pop transition">
              <Icon name={m.icon} className="size-5" style={{ color: crm.color }} />
              <div className="text-[28px] font-semibold tracking-tight mt-3">{listRecords(crm.id, m.key).length}</div>
              <div className="text-sm text-muted">{m.name}</div>
            </Link>
          ))}
        </div>
        <div className="mt-6 grid lg:grid-cols-[1.4fr_1fr] gap-6">
          {pipe && pipeField && (
            <div className="card p-6">
              <div className="font-semibold">{pipe.name} pipeline</div>
              <div className="mt-5 space-y-3">
                {pipeField.options!.map((o) => {
                  const rs = pipeRecs.filter((r) => r.data[pipeField.key] === o);
                  const pct = pipeRecs.length ? (rs.length / pipeRecs.length) * 100 : 0;
                  const sum = valueKey ? rs.reduce((s, r) => s + (Number(r.data[valueKey]) || 0), 0) : null;
                  return (
                    <div key={o}>
                      <div className="flex justify-between text-[13px] mb-1"><span className="text-ink-2">{o}</span><span className="text-muted font-mono">{rs.length}{sum != null ? ` · ${money(crm, sum)}` : ""}</span></div>
                      <div className="h-2 rounded-full bg-paper overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, background: crm.color }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="card p-6">
            <div className="font-semibold mb-3">Recently updated</div>
            {recent.length === 0 ? <p className="text-sm text-muted">Nothing yet. Add your first record from the menu.</p> : (
              <ul className="divide-y divide-line text-sm">
                {recent.map(({ m, r }) => (
                  <li key={r.id} className="py-2.5 flex items-center gap-2.5">
                    <Icon name={m.icon} className="size-3.5 text-faint" />
                    <Link href={`${base}/m/${m.key}/${r.id}`} className="truncate hover:underline">{recordTitle(crm, m, r)}</Link>
                    <span className="ml-auto text-[12px] text-faint shrink-0">{formatDate(r.updatedAt, loc)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="mt-6 card p-6">
          <div className="font-semibold mb-3 flex items-center gap-2"><CalendarClock className="size-4" style={{ color: crm.color }} /> My tasks <span className="text-faint font-normal text-sm">{tasks.length}</span></div>
          {tasks.length === 0 ? <p className="text-sm text-muted">No open tasks assigned to you. Add tasks from any record.</p> : (
            <ul className="divide-y divide-line text-sm">
              {tasks.slice(0, 10).map(({ t, m, r }) => {
                const overdue = t.due && t.due < today;
                return (
                  <li key={t.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <Link href={`${base}/m/${m.key}/${r.id}`} className="font-medium hover:underline">{t.body}</Link>
                    <span className="text-muted text-[13px] truncate">{recordTitle(crm, m, r)}</span>
                    {t.due && <span className={clsx("ml-auto text-[12px] shrink-0", overdue ? "text-coral font-medium" : "text-faint")}>{overdue ? "Overdue · " : "Due "}{formatDayShort(t.due, loc.dateFormat)}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </RuntimeShell>
  );
}
