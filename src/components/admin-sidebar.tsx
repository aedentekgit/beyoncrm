"use client";
import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ExternalLink, LogOut, PanelLeft, ShieldAlert, ShieldCheck } from "lucide-react";
import { Logo } from "./ui";
import { AdminNav } from "./admin-nav";

export const ADMIN_RAIL_COOKIE = "bcrm_admin_rail";

/**
 * The admin console's frame: an ink sidebar that folds into a 72px icon rail on desktop (remembered
 * in a cookie, so the page renders folded with no flash), and the light workspace beside it.
 */
export function AdminShell({ email, twoFactor, attention, initialCollapsed, logout, className, children }: {
  email: string; twoFactor: boolean; attention?: Record<string, number>; initialCollapsed: boolean;
  logout: () => Promise<void>; className?: string; children: React.ReactNode;
}) {
  const [c, setC] = useState(initialCollapsed);
  const toggle = () => setC((v) => {
    document.cookie = `${ADMIN_RAIL_COOKIE}=${v ? "0" : "1"}; path=/admin; max-age=31536000; samesite=lax`;
    return !v;
  });

  return (
    <div className={clsx(className, "md:grid transition-[grid-template-columns] duration-200 ease-out", c ? "md:grid-cols-[72px_minmax(0,1fr)]" : "md:grid-cols-[256px_minmax(0,1fr)]")}>
      <aside className="bg-[linear-gradient(180deg,#121b38_0%,#0d1430_100%)] text-white md:sticky md:top-0 md:h-screen flex flex-col border-r border-black/20 md:overflow-visible z-30">
        <div className={clsx("h-14 md:h-16 flex items-center gap-2.5 shrink-0 border-b border-white/[.06]", c ? "px-5 md:px-0 md:justify-center" : "px-5")}>
          <Link href="/admin" className={clsx("flex items-center gap-2.5", c && "md:hidden")}>
            <Logo dark className="!text-[21px]" />
            <span className="text-[11px] font-semibold uppercase tracking-[.08em] text-[#b9c5ff] bg-[#3355ff]/20 ring-1 ring-inset ring-[#7d93ff]/30 rounded-md px-1.5 h-5 grid place-items-center">Admin</span>
          </Link>
          {/* Folded: the logo mark becomes the expand button on hover. */}
          <button type="button" onClick={toggle} aria-label="Expand sidebar" title="Expand sidebar"
            className={clsx("group/x relative size-10 items-center justify-center rounded-xl hover:bg-white/[.07] cursor-pointer", c ? "hidden md:flex" : "hidden")}>
            <Logo dark markOnly className="transition-opacity group-hover/x:opacity-0" />
            <PanelLeft className="absolute size-[18px] text-white opacity-0 transition-opacity group-hover/x:opacity-100" />
          </button>
          <button type="button" onClick={toggle} aria-label="Collapse sidebar" title="Collapse sidebar"
            className={clsx("ml-auto size-8 place-items-center rounded-lg text-[#8b96b8] hover:bg-white/[.07] hover:text-white cursor-pointer", c ? "hidden" : "hidden md:grid")}>
            <PanelLeft className="size-[17px]" />
          </button>
        </div>

        <div className={clsx("py-3 md:pt-6 md:flex-1", c ? "px-3 md:px-3 md:overflow-visible" : "px-3 md:px-4 md:overflow-y-auto")}>
          <AdminNav attention={attention} collapsed={c} />
        </div>

        <div className="hidden md:block p-3">
          {c ? (
            <div className="flex flex-col items-center gap-2">
              <span className="group/tip relative size-9 rounded-full bg-[#3355ff] text-white grid place-items-center text-[13px] font-semibold">
                {email.slice(0, 1).toUpperCase()}
                <span className={clsx("absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-[#0d1430]", twoFactor ? "bg-[#34d399]" : "bg-[#f5b544]")} />
                <Tip label={`${email} · Two-factor ${twoFactor ? "on" : "off"}`} />
              </span>
              <Link href="/" target="_blank" aria-label="Open site" className="group/tip relative size-9 grid place-items-center rounded-lg text-[#8b96b8] hover:text-white hover:bg-white/[.06]">
                <ExternalLink className="size-4" /><Tip label="Open site" />
              </Link>
              <form action={logout}>
                <button aria-label="Sign out" className="group/tip relative size-9 grid place-items-center rounded-lg text-[#8b96b8] hover:text-white hover:bg-white/[.06] cursor-pointer">
                  <LogOut className="size-4" /><Tip label="Sign out" />
                </button>
              </form>
            </div>
          ) : (
            <div className="rounded-xl bg-white/[.04] ring-1 ring-inset ring-white/[.07] p-3">
              <div className="flex items-center gap-2.5">
                <span className="size-8 shrink-0 rounded-full bg-[#3355ff] text-white grid place-items-center text-[12.5px] font-semibold">{email.slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0">
                  <div className="text-[13px] text-white truncate" title={email}>{email}</div>
                  <div className="flex items-center gap-1 text-[11.5px]">
                    {twoFactor
                      ? <><ShieldCheck className="size-3.5 text-[#6ee7b7]" /><span className="text-[#9fb0cc]">Two-factor on</span></>
                      : <><ShieldAlert className="size-3.5 text-[#f5b544]" /><span className="text-[#f5d9a3]">Two-factor off</span></>}
                  </div>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-white/[.07] flex items-center justify-between text-[12.5px] text-[#8b96b8]">
                <Link href="/" target="_blank" className="inline-flex items-center gap-1 hover:text-white transition-colors">Open site <ExternalLink className="size-3" /></Link>
                <form action={logout}>
                  <button className="inline-flex items-center gap-1 hover:text-white transition-colors cursor-pointer"><LogOut className="size-3.5" /> Sign out</button>
                </form>
              </div>
            </div>
          )}
        </div>
      </aside>
      {children}
    </div>
  );
}

/** Hover label for the folded rail. The parent needs `relative group/tip`. */
export function Tip({ label }: { label: string }) {
  return (
    <span role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 -translate-x-1 whitespace-nowrap rounded-md bg-[#0f1730] px-2 py-1 text-[12px] font-medium text-white opacity-0 shadow-[0_8px_24px_-8px_rgba(0,0,0,.5)] ring-1 ring-white/10 transition max-md:hidden group-hover/tip:translate-x-0 group-hover/tip:opacity-100">
      {label}
    </span>
  );
}
