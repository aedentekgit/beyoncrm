"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Activity, Boxes, Gauge, PlugZap, Server, Users } from "lucide-react";
import { Tip } from "./admin-sidebar";

const GROUPS = [
  { name: "Platform", items: [["", "Overview", Gauge], ["/activity", "Activity", Activity]] },
  { name: "People", items: [["/users", "Users", Users], ["/crms", "CRMs", Boxes]] },
  { name: "Setup", items: [["/integrations", "Integrations", PlugZap], ["/system", "System", Server]] },
] as const;

/** Grouped by the job each page does. On phones it becomes one scrollable row. */
export function AdminNav({ attention, collapsed: c }: { attention?: Record<string, number>; collapsed?: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex md:flex-col gap-1 md:gap-6 overflow-x-auto md:overflow-visible [scrollbar-width:none]">
      {GROUPS.map((g) => (
        <div key={g.name} className="flex md:flex-col gap-1 md:gap-0.5 shrink-0">
          {c ? <div aria-hidden className="hidden md:block mx-auto mb-2 h-px w-6 bg-white/[.1] first:hidden" /> : <div className="hidden md:block px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-[.12em] text-[#6f7ba0]">{g.name}</div>}
          {g.items.map(([href, label, I]) => {
            const active = href ? path.startsWith(`/admin${href}`) : path === "/admin";
            const count = attention?.[href];
            return (
              <Link key={href} href={`/admin${href}`} prefetch aria-current={active ? "page" : undefined} aria-label={c ? label : undefined}
                className={clsx(
                  "group/tip relative inline-flex items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] whitespace-nowrap transition-colors",
                  c && "md:size-11 md:px-0 md:mx-auto md:justify-center",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d93ff]",
                  active ? "bg-white/[.1] text-white font-medium shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]" : "text-[#b4bdd6] hover:text-white hover:bg-white/[.05]",
                )}>
                {active && <span aria-hidden className={clsx("hidden md:block absolute top-2 bottom-2 w-[3px] rounded-r bg-[#7d93ff]", c ? "-left-3" : "-left-4")} />}
                <I className={clsx("size-[17px] shrink-0", active ? "text-[#9fb0ff]" : "text-[#7f8aab]")} />
                <span className={clsx("flex-1", c && "md:hidden")}>{label}</span>
                {!!count && c && <span aria-hidden className="hidden md:block absolute top-1.5 right-1.5 size-2 rounded-full bg-[#f5b544] ring-2 ring-[#121b38]" />}
                {c && <Tip label={count ? `${label} · ${count} to look at` : label} />}
                {!!count && <span className={clsx(c && "md:hidden", "min-w-5 h-5 px-1.5 rounded-full bg-[#f5b544] text-[#3a2600] text-[11px] font-semibold grid place-items-center tabular-nums")} aria-label={`${count} to look at`}>{count}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
