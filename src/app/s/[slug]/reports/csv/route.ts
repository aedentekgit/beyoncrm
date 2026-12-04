import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { canSee, crmLocale, liveSchema, listRecords } from "@/lib/crm";
import { toCsv } from "@/lib/csv";
import { read } from "@/lib/db";
import { todayIn } from "@/lib/format";
import { runtimeAccess } from "@/lib/runtime";
import { RANGES, byOption, createdSince, lastMonths, perMonth, rangeOf, taskStats, tasksByAssignee } from "@/lib/reports-core";

/** The Reports page as a CSV: one section per block, same numbers and the same field visibility. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await runtimeAccess(slug, "/reports");
  if (!a.ok) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const { crm, role } = a;
  const mods = liveSchema(crm).modules;
  const mod = mods.find((x) => x.key === sp.get("m")) ?? mods[0];
  if (!mod) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const range = rangeOf(sp.get("range") ?? undefined);
  const R = RANGES[range];
  const today = todayIn(crmLocale(crm).timeZone);
  const since = new Date(Date.now() - R.days * 864e5).toISOString();
  const acts = read().activities[crm.id] ?? [];
  const recs = listRecords(crm.id, mod.key);
  const t = taskStats(acts, today, since);
  const rows: (string | number)[][] = [
    ["Report", `${crm.name} · ${mod.name}`], ["Period", R.label], ["Exported", new Date().toISOString()], [],
    ["Summary", "Value"],
    ["Records (all modules)", mods.reduce((n, m) => n + listRecords(crm.id, m.key).length, 0)],
    [`${mod.name} added in period`, createdSince(recs, since)],
    ["Open tasks", t.open], ["Overdue tasks", t.overdue], ["Tasks done in period", t.doneRecently], ["Tasks done (all time, %)", t.rate], [],
    ["Month", `New ${mod.name.toLowerCase()}`],
    ...perMonth(recs, lastMonths(R.months)).map((x) => [x.month, x.n]),
  ];
  const valueKey = mod.fields.find((f) => f.key === mod.valueField && canSee(f, role))?.key;
  for (const f of mod.fields.filter((x) => x.type === "select" && x.options?.length && canSee(x, role) && !x.sensitive)) {
    const withValue = f.key === mod.pipelineField && valueKey ? valueKey : undefined;
    rows.push([], [f.label, "Count", ...(withValue ? ["Value"] : [])]);
    for (const r of byOption(recs, f.key, f.options!, withValue)) rows.push([r.option || "(empty)", r.n, ...(withValue ? [r.sum ?? 0] : [])]);
  }
  rows.push([], ["Person", "Open tasks", "Overdue", "Done"]);
  for (const p of tasksByAssignee(acts.filter((x) => x.module === mod.key), today)) rows.push([p.who || "Unassigned", p.open, p.overdue, p.done]);
  await audit(crm.id, a.user.email, "report.exported", mod.key, { range });
  return new NextResponse(toCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${crm.slug}-report-${mod.key}-${range}.csv"`, "Cache-Control": "no-store" },
  });
}
