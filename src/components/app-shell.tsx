"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  Home, LayoutGrid, Plus, PanelLeft, Search, ChevronsUpDown, Settings, LogOut, LifeBuoy, Menu, X,
} from "lucide-react";
import { Logo } from "./ui";

export interface ShellCrm { id: string; name: string; color: string; live: boolean; href: string }

const COLLAPSE_KEY = "bcrm.sidebar.collapsed";
const ACTIVE = "bg-white text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,.06),0_0_0_1px_rgba(15,23,42,.05)]";

export function AppShell({ user, crms, logout, children }: {
  user: { name: string; email: string };
  crms: ShellCrm[];
  logout: () => Promise<void>;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try { setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1"); } catch {}
  }, []);
  useEffect(() => setMobileOpen(false), [pathname]);

  const toggle = () => {
    setCollapsed((c) => {
      try { localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1"); } catch {}
      return !c;
    });
  };

  return (
    <div className="dash min-h-screen bg-white">
      {/* Mobile drawer backdrop */}
      {mobileOpen && <div className="fixed inset-0 z-40 bg-ink/30 md:hidden" onClick={() => setMobileOpen(false)} />}

      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex flex-col bg-[#f7f7f5] border-r border-black/[.06] transition-[width,transform] duration-200 ease-out",
          collapsed ? "md:w-[56px]" : "md:w-[224px]",
          "w-[256px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <Sidebar user={user} crms={crms} collapsed={collapsed} onToggle={toggle} onClose={() => setMobileOpen(false)} logout={logout} />
      </aside>

      <div className={clsx("transition-[padding] duration-200 ease-out", collapsed ? "md:pl-[56px]" : "md:pl-[224px]")}>
        <TopBar onMenu={() => setMobileOpen(true)} user={user} />
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}

function Sidebar({ user, crms, collapsed, onToggle, onClose, logout }: {
  user: { name: string; email: string };
  crms: ShellCrm[];
  collapsed: boolean;
  onToggle: () => void;
  onClose: () => void;
  logout: () => Promise<void>;
}) {
  const pathname = usePathname();
  // Collapsing only applies from md up; the mobile drawer is always the full sidebar.
  const c = collapsed;
  const full = c ? "md:hidden" : "";
  const pad = c ? "px-3 md:px-[10px]" : "px-3";

  return (
    <>
      {/* Header */}
      <div className={clsx("h-14 shrink-0 flex items-center", c ? "px-3 md:px-0 md:justify-center" : "px-3")}>
        <Link href="/app" className={clsx("pl-1", full)}><Logo className="!text-[21px]" /></Link>
        {/* Collapsed: the logo mark turns into the expand button on hover */}
        <button onClick={onToggle} aria-label="Expand sidebar" title="Expand sidebar"
          className={clsx("group/x relative size-9 items-center justify-center rounded-[10px] hover:bg-black/[.05] cursor-pointer", c ? "hidden md:flex" : "hidden")}>
          <Logo markOnly className="transition-opacity group-hover/x:opacity-0" />
          <PanelLeft className="absolute size-[17px] text-ink-2 opacity-0 transition-opacity group-hover/x:opacity-100" />
        </button>
        <button onClick={onToggle} aria-label="Collapse sidebar" title="Collapse sidebar"
          className={clsx("ml-auto size-8 place-items-center rounded-lg text-faint hover:bg-black/[.05] hover:text-ink-2 cursor-pointer", c ? "hidden" : "hidden md:grid")}>
          <PanelLeft className="size-[17px]" />
        </button>
        <button onClick={onClose} aria-label="Close menu" className="ml-auto md:hidden size-8 grid place-items-center rounded-lg text-muted hover:bg-black/[.05] cursor-pointer">
          <X className="size-[17px]" />
        </button>
      </div>

      {/* Primary actions */}
      <div className={clsx("space-y-1.5", pad)}>
        <Link href="/build" aria-label="Create new CRM"
          className={clsx(
            "group/tip relative flex items-center gap-2 h-9 rounded-[10px] bg-white text-brand-ink text-[13.5px] font-medium",
            "border border-brand/35 shadow-[0_1px_2px_rgba(29,58,216,.08)] hover:border-brand/60 hover:bg-brand-soft/60 transition",
            c ? "px-3 md:px-0 md:justify-center" : "px-3",
          )}>
          <Plus className="size-4 shrink-0" strokeWidth={2.25} />
          <span className={full}>Create new CRM</span>
          {c && <Tip label="Create new CRM" />}
        </Link>
        <div className={full}><CrmPicker crms={crms} /></div>
      </div>

      {/* Navigation */}
      <nav className={clsx("mt-4 space-y-px", pad)}>
        <NavItem href="/app" icon={Home} label="Home" active={pathname === "/app"} collapsed={c} />
        <NavItem href="/app/crms" icon={LayoutGrid} label="All CRMs" active={pathname === "/app/crms"} collapsed={c} />
        <NavItem href="/app/settings" icon={Settings} label="Settings" active={pathname.startsWith("/app/settings")} collapsed={c} />
      </nav>

      {/* Your CRMs */}
      <div className={clsx("mt-5 flex-1 min-h-0 overflow-y-auto", pad)}>
        <div className={clsx("flex items-center justify-between px-2 mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint", full)}>
          <span>Your CRMs</span><span className="tabular-nums tracking-normal">{crms.length}</span>
        </div>
        {c && crms.length > 0 && <div className="hidden md:block mx-auto mb-2 h-px w-6 bg-black/[.08]" />}
        {crms.length === 0 ? (
          <p className={clsx("px-2 text-[12px] text-faint leading-relaxed", full)}>Your CRMs show up here once you build one.</p>
        ) : (
          <div className="space-y-px">
            {crms.map((x) => {
              const active = pathname.startsWith(`/app/crm/${x.id}`);
              return (
                <Link key={x.id} href={x.href} title={c ? x.name : undefined}
                  className={clsx("flex items-center gap-2.5 h-8 rounded-lg text-[13px] transition",
                    c ? "px-2 md:px-0 md:justify-center md:h-9" : "px-2",
                    active ? ACTIVE : "text-ink-2 hover:bg-black/[.04]")}>
                  {/* Expanded: small swatch. Collapsed rail: lettered tile with live dot. */}
                  <span className={clsx("size-3.5 rounded-[4px] shrink-0", c && "md:hidden")} style={{ background: x.color }} />
                  {c && (
                    <span className="relative hidden md:grid size-6 rounded-[6px] place-items-center text-white text-[11px] font-semibold" style={{ background: x.color }}>
                      {x.name.slice(0, 1).toUpperCase()}
                      {x.live && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-mint ring-2 ring-[#f7f7f5]" />}
                    </span>
                  )}
                  <span className={clsx("truncate", full)}>{x.name}</span>
                  {x.live && <span className={clsx("ml-auto size-1.5 rounded-full bg-mint shrink-0", full)} title="Live" />}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className={clsx("py-3 space-y-px border-t border-black/[.06]", pad)}>
        <NavItem href="mailto:support@beyoncrm.app" icon={LifeBuoy} label="Support & feedback" collapsed={c} />
        <div className={clsx("mt-1.5 flex items-center gap-2 rounded-[10px]", c ? "p-1.5 md:flex-col-reverse md:p-0 md:gap-1.5" : "p-1.5 hover:bg-black/[.03]")}>
          <Link href="/app/settings" title={c ? user.name : undefined} className="flex items-center gap-2.5 min-w-0 flex-1">
            <Avatar name={user.name} />
            <div className={clsx("min-w-0 leading-tight", full)}>
              <div className="text-[13px] font-medium text-ink truncate">{user.name}</div>
              <div className="text-[11.5px] text-faint truncate">{user.email}</div>
            </div>
          </Link>
          <form action={logout}>
            <button aria-label="Sign out" title={c ? undefined : "Sign out"}
              className={clsx("group/tip relative grid place-items-center rounded-lg text-faint hover:text-coral hover:bg-coral-soft cursor-pointer transition", c ? "size-8 md:size-9" : "size-8")}>
              <LogOut className="size-4" />
              {c && <Tip label="Sign out" />}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

/** Hover label for the collapsed rail. The parent needs `relative group/tip`. */
function Tip({ label }: { label: string }) {
  return (
    <span role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 -translate-x-1 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[12px] font-medium text-white opacity-0 shadow-pop transition max-md:hidden group-hover/tip:translate-x-0 group-hover/tip:opacity-100">
      {label}
    </span>
  );
}

function NavItem({ href, icon: I, label, active, collapsed }: {
  href: string; icon: React.ComponentType<{ className?: string }>; label: string; active?: boolean; collapsed: boolean;
}) {
  return (
    <Link href={href} aria-label={label}
      className={clsx(
        "group/tip relative flex items-center gap-2.5 h-8 rounded-lg text-[13.5px] transition",
        collapsed ? "px-2.5 md:px-0 md:justify-center md:h-9" : "px-2.5",
        active ? ACTIVE : "text-ink-2 hover:bg-black/[.04] hover:text-ink",
      )}>
      <I className={clsx("size-4 shrink-0", active ? "text-brand" : "text-muted group-hover/tip:text-ink-2")} />
      <span className={clsx("truncate", collapsed && "md:hidden")}>{label}</span>
      {collapsed && <Tip label={label} />}
    </Link>
  );
}

function CrmPicker({ crms }: { crms: ShellCrm[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const current = crms.find((c) => pathname.startsWith(`/app/crm/${c.id}`));
  return (
    <label className="relative flex items-center h-9 rounded-[10px] border border-black/[.09] bg-white px-3 text-[13.5px] shadow-[0_1px_2px_rgba(15,23,42,.04)] hover:border-black/[.16] transition">
      {current && <span className="size-3 rounded-[3px] mr-2 shrink-0" style={{ background: current.color }} />}
      <span className={clsx("truncate flex-1", !current && "text-ink-2")}>{current?.name ?? "Select a CRM"}</span>
      <ChevronsUpDown className="size-3.5 text-faint shrink-0" />
      <select aria-label="Select a CRM" value={current?.id ?? ""} disabled={crms.length === 0}
        onChange={(e) => { const t = crms.find((c) => c.id === e.target.value); if (t) router.push(t.href); }}
        className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed">
        <option value="" disabled>Select a CRM</option>
        {crms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}

function TopBar({ onMenu, user }: { onMenu: () => void; user: { name: string } }) {
  const pathname = usePathname();
  const search = useRef<HTMLInputElement>(null);
  // "/" jumps to search, like most dashboards.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || t.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      search.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className="sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-black/[.06]">
      <div className="h-full flex items-center gap-2 sm:gap-3 px-3 sm:px-6">
        <button onClick={onMenu} aria-label="Open menu" className="md:hidden size-9 shrink-0 grid place-items-center rounded-lg text-ink-2 hover:bg-black/[.05] cursor-pointer">
          <Menu className="size-5" />
        </button>
        <Link href="/app" aria-label="Home" className="md:hidden shrink-0"><Logo markOnly /></Link>
        <form action="/app/crms" className="flex-1 min-w-0 max-w-[460px]">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-faint pointer-events-none" />
            <input ref={search} name="q" type="search" placeholder="Search CRMs" key={pathname} aria-label="Search your CRMs"
              className="peer w-full h-9 rounded-[10px] border border-black/[.09] bg-[#f7f7f5] pl-9 pr-10 text-[14px] placeholder:text-faint outline-none focus:bg-white focus:border-brand focus:shadow-[0_0_0_4px_rgba(51,85,255,.12)] transition" />
            <kbd className="max-sm:hidden absolute right-2.5 top-1/2 -translate-y-1/2 h-5 min-w-5 px-1.5 rounded-md border border-black/[.1] bg-white text-[11px] font-sans text-faint grid place-items-center peer-focus:hidden">/</kbd>
          </label>
        </form>
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <Link href="/build" className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 rounded-full bg-ink text-white text-[13.5px] font-medium hover:bg-ink-2 transition shadow-[0_1px_2px_rgba(15,23,42,.25)]">
            <Plus className="size-4" /> <span className="max-sm:hidden">New CRM</span>
          </Link>
          <Link href="/app/settings" aria-label="Account settings" className="rounded-full focus-visible:ring-2 focus-visible:ring-brand/40"><Avatar name={user.name} /></Link>
        </div>
      </div>
    </header>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="size-8 shrink-0 rounded-full bg-gradient-to-br from-[#2b303b] to-ink text-white text-[12px] font-semibold grid place-items-center ring-2 ring-white shadow-[0_1px_2px_rgba(15,23,42,.2)]">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
