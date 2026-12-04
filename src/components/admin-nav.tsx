"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Activity, Boxes, Gauge, PlugZap, Server, Users } from "lucide-react";

const GROUPS = [
  { name: "Platform", items: [["", "Overview", Gauge], ["/activity", "Activity", Activity]] },
  { name: "People", items: [["/users", "Users", Users], ["/crms", "CRMs", Boxes]] },
  { name: "Setup", items: [["/integrations", "Integrations", PlugZap], ["/system", "System", Server]] },
] as const;

/** Grouped by the job each page does. On phones it becomes one scrollable row. */
export function AdminNav({ attention }: { attention?: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex md:flex-col gap-1 md:gap-6 overflow-x-auto md:overflow-visible [scrollbar-width:none]">
      {GROUPS.map((g) => (
        <div key={g.name} className="flex md:flex-col gap-1 md:gap-0.5 shrink-0">
          <div className="hidden md:block px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-[.12em] text-[#6f7ba0]">{g.name}</div>
          {g.items.map(([href, label, I]) => {
            const active = href ? path.startsWith(`/admin${href}`) : path === "/admin";
            const count = attention?.[href];
            return (
              <Link key={href} href={`/admin${href}`} prefetch aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative inline-flex items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] whitespace-nowrap transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d93ff]",
                  active ? "bg-white/[.1] text-white font-medium shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]" : "text-[#b4bdd6] hover:text-white hover:bg-white/[.05]",
                )}>
                {active && <span aria-hidden className="hidden md:block absolute -left-4 top-2 bottom-2 w-[3px] rounded-r bg-[#7d93ff]" />}
                <I className={clsx("size-[17px] shrink-0", active ? "text-[#9fb0ff]" : "text-[#7f8aab]")} />
                <span className="flex-1">{label}</span>
                {!!count && <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#f5b544] text-[#3a2600] text-[11px] font-semibold grid place-items-center tabular-nums" aria-label={`${count} to look at`}>{count}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
