import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight, Info } from "lucide-react";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { settingStatus } from "@/lib/config";
import { paymentProvider } from "@/lib/billing";
import { read } from "@/lib/db";
import { formatDate, formatDayShort, todayIn } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { AdminHeader, MetricBand, Panel } from "@/components/admin-ui";

export const metadata = { title: { absolute: "Overview · Admin · BeyonCRM" } };

const DAYS = 14;

type Item = { tone: "warn" | "info"; text: string; href: string };

export default async function AdminOverview() {
  await requireAdmin();
  const db = read();
  const loc = adminLocale();
  const now = Date.now();
  const week = now - 7 * 864e5;

  // ---- Numbers --------------------------------------------------------------------------
  const records = Object.values(db.records).reduce((a, mods) => a + Object.values(mods).reduce((b, r) => b + r.length, 0), 0);
  const paying = db.crms.filter((c) => c.plan !== "free" && !c.suspended);
  const price = (id: string) => PLANS.find((p) => p.id === id);
  const mrr = paying.reduce((a, c) => a + (price(c.plan)?.priceUsd ?? 0), 0);
  const mrrInr = paying.reduce((a, c) => a + (price(c.plan)?.priceInr ?? 0), 0);
  const newThisWeek = db.users.filter((u) => new Date(u.createdAt).getTime() > week).length;
  const active = new Set(db.sessions.filter((s) => new Date(s.lastSeenAt).getTime() > week).map((s) => s.userId)).size;
  const live = db.crms.filter((c) => c.status === "live" && !c.suspended).length;
  const storageMb = db.files.reduce((a, f) => a + f.size, 0) / 1048576;

  // ---- Sign-ups per day, in the admin's time zone ---------------------------------------
  const dayKey = (iso: string) => formatDate(iso, { dateFormat: "ymd", timeZone: loc.timeZone });
  const today = todayIn(loc.timeZone);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (DAYS - 1 - i));
    return d.toISOString().slice(0, 10);
  });
  const perDay = new Map(days.map((d) => [d, 0]));
  for (const u of db.users) { const k = dayKey(u.createdAt); if (perDay.has(k)) perDay.set(k, perDay.get(k)! + 1); }
  const series = days.map((d) => ({ day: d, n: perDay.get(d)! }));
  const total14 = series.reduce((a, s) => a + s.n, 0);
  const max = Math.max(1, ...series.map((s) => s.n));

  // ---- What needs the owner's attention ------------------------------------------------------
  const items: Item[] = [];
  const missing = [
    ["RESEND_API_KEY", "Email isn't connected: invites, password resets and alerts aren't being sent"],
  ] as const;
  for (const [k, text] of missing) if (!settingStatus(k).source) items.push({ tone: "warn", text, href: "/admin/integrations" });
  if (!settingStatus("GEMINI_API_KEY").source && !settingStatus("ANTHROPIC_API_KEY").source) items.push({ tone: "warn", text: "No AI is connected (Gemini or Claude), so “describe your business” uses template matching", href: "/admin/integrations" });
  if (!paymentProvider()) items.push({ tone: "warn", text: "Payments aren't connected: upgrades switch plans without charging. Finish the Paddle setup.", href: "/admin/integrations" });
  const failed = db.audit.filter((e) => (e.action === "login.failed" || e.action === "admin.login_failed") && new Date(e.at).getTime() > week).length;
  if (failed) items.push({ tone: failed >= 10 ? "warn" : "info", text: `${failed} failed sign-in${failed === 1 ? "" : "s"} in the last 7 days`, href: "/admin/activity?kind=login." });
  const unconfirmed = db.users.filter((u) => u.emailVerified === false).length;
  if (unconfirmed) items.push({ tone: "info", text: `${unconfirmed} account${unconfirmed === 1 ? " hasn't" : "s haven't"} confirmed their email`, href: "/admin/users?status=unverified" });
  const pendingDomains = db.crms.flatMap((c) => c.domains.filter((d) => d.status !== "verified")).length;
  if (pendingDomains) items.push({ tone: "info", text: `${pendingDomains} custom domain${pendingDomains === 1 ? " is" : "s are"} waiting for DNS`, href: "/admin/crms" });
  const nearLimit = db.crms.filter((c) => {
    const lim = price(c.plan)?.limits.records ?? Infinity;
    return Object.values(db.records[c.id] ?? {}).reduce((a, r) => a + r.length, 0) >= lim * 0.8;
  });
  for (const c of nearLimit) items.push({ tone: "info", text: `${c.name} is near its record limit: an upgrade opportunity`, href: `/admin/crms/${c.id}` });
  const suspended = db.users.filter((u) => u.suspended).length + db.crms.filter((c) => c.suspended).length;
  if (suspended) items.push({ tone: "info", text: `${suspended} suspended account${suspended === 1 ? "" : "s"} or CRM${suspended === 1 ? "" : "s"}`, href: "/admin/users?status=suspended" });

  const recentUsers = [...db.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const recentCrms = [...db.crms].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const ownerOf = (id: string) => db.users.find((u) => u.id === id)?.email ?? "deleted account";
  const plans = PLANS.map((p) => ({ p, n: db.crms.filter((c) => c.plan === p.id).length }));
  const maxPlan = Math.max(1, ...plans.map((x) => x.n));

  return (
    <>
      <AdminHeader eyebrow="Platform" title="Overview" description={`How BeyonCRM is doing. Today is ${formatDate(new Date().toISOString(), { dateFormat: "long", timeZone: loc.timeZone })}.`} />

      <MetricBand metrics={[
        { label: "Monthly revenue", value: `$${mrr.toLocaleString()}`, detail: <>₹{mrrInr.toLocaleString("en-IN")} at India prices<br />{paying.length} paid CRM{paying.length === 1 ? "" : "s"}</> },
        { label: "Accounts", value: db.users.length.toLocaleString(), detail: <>{newThisWeek} new this week<br />{active} active in the last 7 days</>, href: "/admin/users" },
        { label: "CRMs", value: db.crms.length.toLocaleString(), detail: <>{live} live<br />{db.crms.length - live} draft or suspended</>, href: "/admin/crms" },
        { label: "Records", value: records.toLocaleString(), detail: <>{db.files.length} file{db.files.length === 1 ? "" : "s"}, {storageMb < 1 ? "under 1" : storageMb.toFixed(1)} MB<br />{db.audit.length.toLocaleString()} audit events</> },
      ]} />

      <div className="mt-6 grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-6">
        <Panel title={`Sign-ups, last ${DAYS} days`} action={<span className="text-[13px] text-[#5b647a] tabular-nums">{total14} total</span>}>
          <SignupChart series={series} max={max} fmt={(d) => formatDayShort(d, "long")} />
        </Panel>

        <Panel title="Needs attention" action={items.length ? <span className="text-[13px] text-[#5b647a] tabular-nums">{items.length}</span> : undefined} flush>
          {items.length === 0 ? (
            <div className="px-5 pb-6 pt-2 flex items-center gap-2.5 text-[14px] text-[#0f6b4e]"><CheckCircle2 className="size-5" /> All clear. Nothing needs you right now.</div>
          ) : (
            <ul className="divide-y divide-[#eef1f6] border-t border-[#eef1f6]">
              {items.slice(0, 7).map((it, i) => (
                <li key={i}>
                  <Link href={it.href} className="group flex items-start gap-3 px-5 py-3 hover:bg-[#f7f8fb] focus-visible:outline-2 focus-visible:outline-[#3355ff] focus-visible:-outline-offset-2">
                    {it.tone === "warn" ? <AlertTriangle className="size-4 mt-0.5 shrink-0 text-[#c27803]" aria-label="Warning" /> : <Info className="size-4 mt-0.5 shrink-0 text-[#5b6fd6]" aria-label="Note" />}
                    <span className="flex-1 text-[13.5px] leading-snug text-[#1f2a44]">{it.text}</span>
                    <ChevronRight className="size-4 mt-0.5 text-[#b0b8c9] group-hover:text-[#5b647a]" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid md:grid-cols-2 xl:grid-cols-3 gap-6">
        <Panel title="CRMs by plan">
          <ul className="space-y-3.5">
            {plans.map(({ p, n }) => (
              <li key={p.id} title={`${p.name}: ${n} CRM${n === 1 ? "" : "s"}`}>
                <div className="flex justify-between text-[13.5px] mb-1.5">
                  <span className="text-[#1f2a44]">{p.name} <span className="text-[#8a93a8]">{p.priceUsd ? `$${p.priceUsd}/mo` : "free"}</span></span>
                  <span className="tabular-nums font-medium">{n}</span>
                </div>
                <div className="h-2 rounded-full bg-[#eef1f6] overflow-hidden">
                  <div className="h-full rounded-full bg-[#3355ff]" style={{ width: n ? `${Math.max(4, (n / maxPlan) * 100)}%` : 0 }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Newest accounts" action={<Link href="/admin/users" className="text-[13px] text-[#3355ff] hover:underline">All users</Link>} flush>
          <ul className="divide-y divide-[#eef1f6] border-t border-[#eef1f6]">
            {recentUsers.map((u) => (
              <li key={u.id}>
                <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-[#f7f8fb]">
                  <span className="size-8 rounded-full bg-[#e8ecff] text-[#2a3fb8] grid place-items-center text-[13px] font-semibold shrink-0">{u.name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium truncate">{u.name}</span>
                    <span className="block text-[12.5px] text-[#7a8399] truncate">{u.email}</span>
                  </span>
                  <span className="text-[12px] text-[#8a93a8] shrink-0 tabular-nums">{formatDate(u.createdAt, loc)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Newest CRMs" action={<Link href="/admin/crms" className="text-[13px] text-[#3355ff] hover:underline">All CRMs</Link>} flush>
          <ul className="divide-y divide-[#eef1f6] border-t border-[#eef1f6]">
            {recentCrms.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/crms/${c.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-[#f7f8fb]">
                  <span className="size-8 rounded-lg grid place-items-center text-white text-[13px] font-semibold shrink-0" style={{ background: c.color }}>{c.name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium truncate">{c.name}</span>
                    <span className="block text-[12.5px] text-[#7a8399] truncate">{ownerOf(c.ownerId)}</span>
                  </span>
                  <span className={`text-[12px] font-medium px-2 h-6 rounded-md grid place-items-center shrink-0 ${c.plan === "free" ? "bg-[#f0f2f6] text-[#5b647a]" : "bg-[#e8ecff] text-[#2a3fb8]"}`}>{price(c.plan)?.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

/** One series, so one hue and no legend. Each bar has a hover label; a table carries the same data for screen readers. */
function SignupChart({ series, max, fmt }: { series: { day: string; n: number }[]; max: number; fmt: (d: string) => string }) {
  const W = 560, H = 150, gap = 6;
  const bw = (W - gap * (series.length - 1)) / series.length;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full h-auto" role="img" aria-label={`Sign-ups per day for the last ${series.length} days`}>
        <line x1={0} x2={W} y1={H} y2={H} stroke="#e3e7ef" strokeWidth={1} />
        <text x={0} y={10} fontSize={11} fill="#8a93a8">{max}</text>
        <line x1={18} x2={W} y1={6} y2={6} stroke="#eef1f6" strokeDasharray="2 4" />
        {series.map((s, i) => {
          const h = s.n ? Math.max(4, (s.n / max) * (H - 14)) : 0;
          const x = i * (bw + gap);
          return (
            <g key={s.day} className="group">
              {/* A full-height invisible target makes thin or empty bars easy to hover. */}
              <rect x={x} y={0} width={bw} height={H} fill="transparent"><title>{`${fmt(s.day)}: ${s.n} sign-up${s.n === 1 ? "" : "s"}`}</title></rect>
              {s.n > 0 && <path d={`M${x},${H} v${-(h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${h - 4} z`} className="fill-[#3355ff] group-hover:fill-[#1f3bd6] pointer-events-none" />}
              {s.n === 0 && <rect x={x} y={H - 2} width={bw} height={2} rx={1} fill="#e3e7ef" className="pointer-events-none" />}
            </g>
          );
        })}
        <text x={0} y={H + 17} fontSize={11} fill="#8a93a8">{fmt(series[0].day)}</text>
        <text x={W} y={H + 17} fontSize={11} fill="#8a93a8" textAnchor="end">Today</text>
      </svg>
      <table className="sr-only">
        <caption>Sign-ups per day</caption>
        <tbody>{series.map((s) => <tr key={s.day}><th scope="row">{fmt(s.day)}</th><td>{s.n}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
