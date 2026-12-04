import Link from "next/link";
import { BarChart3, Bell, CalendarDays, LayoutDashboard, Lock, Search, ShieldAlert } from "lucide-react";
import clsx from "clsx";
import { liveSchema } from "@/lib/crm";
import { read } from "@/lib/db";
import { plan } from "@/lib/plans";
import type { Access } from "@/lib/runtime";
import { Icon } from "./icon";
import { CrmMark, logoUrl } from "./crm-mark";
import { logout } from "@/app/(auth)/actions";

/** Branding shows on Free; paid plans choose (default hidden). */
export const showsBranding = (crm: { plan: string; showBranding?: boolean }) => crm.plan === "free" || !!crm.showBranding;

export function RuntimeShell({ a, active, children }: { a: Extract<Access, { ok: true }>; active?: string; children: React.ReactNode }) {
  const { crm, base, user, role } = a;
  const mods = liveSchema(crm).modules;
  const me = user.email.toLowerCase();
  const unread = read().notifications.filter((n) => n.crmId === crm.id && n.email === me && !n.read).length;
  const item = (on: boolean) => clsx("flex items-center gap-2.5 px-2.5 h-9 rounded-lg whitespace-nowrap", on ? "bg-white/10 text-white" : "hover:bg-white/5");
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]" style={{ ["--crm" as string]: crm.color }}>
      <aside className="bg-[#0d0f15] text-white/70 md:sticky md:top-0 md:h-screen flex md:flex-col">
        <div className="h-14 md:h-16 px-4 flex items-center gap-2.5 text-white font-semibold tracking-tight shrink-0">
          <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm, base)} className="size-7 rounded-lg text-[13px]" />
          <span className="truncate">{crm.name}</span>
        </div>
        <form action={`${base}/search`} className="px-2.5 pb-1 max-md:hidden">
          <label className="relative block">
            <Search className="size-3.5 absolute left-2.5 top-2.5 text-white/40" />
            <input name="q" type="search" placeholder="Search everything" aria-label={`Search ${crm.name}`}
              className="w-full h-8 rounded-lg bg-white/[.07] pl-8 pr-2 text-[13px] text-white placeholder:text-white/35 focus:outline-none focus:bg-white/[.12]" />
          </label>
        </form>
        <nav className="flex-1 px-2.5 py-2 text-[14px] max-md:flex max-md:overflow-x-auto md:space-y-0.5 md:overflow-y-auto">
          <Link href={base || "/"} className={item(!active)}><LayoutDashboard className="size-4" /> Dashboard</Link>
          <Link href={`${base}/calendar`} className={item(active === "__calendar")}><CalendarDays className="size-4" /> Calendar</Link>
          <Link href={`${base}/reports`} className={item(active === "__reports")}><BarChart3 className="size-4" /> Reports</Link>
          <Link href={`${base}/search`} className={clsx(item(active === "__search"), "md:hidden")}><Search className="size-4" /> Search</Link>
          <Link href={`${base}/notifications`} className={item(active === "__notifications")}>
            <Bell className="size-4" /> Notifications
            {unread > 0 && <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-[var(--crm)] text-white text-[11px] font-semibold grid place-items-center tabular-nums" aria-label={`${unread} unread`}>{unread > 99 ? "99+" : unread}</span>}
          </Link>
          <div className="max-md:hidden h-px bg-white/10 my-2 mx-2.5" />
          {mods.map((m) => (
            <Link key={m.key} href={`${base}/m/${m.key}`} className={item(active === m.key)}>
              <Icon name={m.icon} className="size-4" /> {m.name}
            </Link>
          ))}
        </nav>
        <div className="p-3 border-white/10 md:border-t text-[13px] max-md:hidden">
          <div className="px-2 text-white/85 truncate">{user.email}</div>
          <div className="px-2 text-white/40 capitalize flex items-center gap-1.5">{role}{user.mfaEnabled && <><span>·</span><Lock className="size-3" /> MFA</>}</div>
          <form action={logout}><button className="mt-2 px-2 text-white/50 hover:text-white cursor-pointer">Sign out</button></form>
          {showsBranding(crm) && <div className="mt-3 px-2 text-[11px] text-white/30">Built with BeyonCRM{crm.plan === "free" ? ` · ${plan(crm.plan).name}` : ""}</div>}
        </div>
      </aside>
      <main className="min-w-0 bg-paper">{children}</main>
    </div>
  );
}

export function Blocked({ reason, name }: { reason: string; name?: string }) {
  const copy: Record<string, [string, string]> = {
    not_found: ["CRM not found", "Check the address. This CRM may have moved or been removed."],
    ip: ["Access restricted", "This CRM only allows connections from approved networks. Connect to your office network or VPN."],
    mfa: ["Two-factor required", "The owner requires two-factor sign-in. Set it up in your BeyonCRM account, then come back."],
    no_access: ["You don't have access", "Ask the CRM owner to add your email to the team."],
    not_live: ["Not published yet", "The owner hasn't published this CRM. Check back soon."],
    suspended: ["This CRM is unavailable", "It has been suspended. The owner can contact BeyonCRM support to restore it."],
  };
  const [t, b] = copy[reason] ?? copy.not_found;
  return (
    <div className="min-h-screen grid place-items-center bg-paper px-4">
      <div className="card p-10 max-w-md text-center">
        <ShieldAlert className="size-8 mx-auto text-ink-2" />
        <h1 className="mt-4 text-xl font-semibold">{t}</h1>
        {name && <div className="text-sm text-faint mt-1">{name}</div>}
        <p className="text-muted mt-2 text-sm">{b}</p>
        {reason === "mfa" && <a href="/app/settings/security" className="inline-block mt-5 text-brand font-medium text-sm">Set up two-factor →</a>}
      </div>
    </div>
  );
}
