"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { LayoutDashboard, Blocks, Globe, ShieldCheck, Users, ScrollText, CreditCard, Code2, Palette, Settings, Workflow, FileInput, Webhook } from "lucide-react";

const TABS = [
  ["", "Overview", LayoutDashboard], ["/builder", "Builder", Blocks], ["/branding", "Branding", Palette], ["/domains", "Domains", Globe], ["/security", "Security", ShieldCheck],
  ["/team", "Team", Users], ["/automations", "Automations", Workflow], ["/forms", "Forms", FileInput], ["/api", "API", Webhook], ["/audit", "Audit log", ScrollText], ["/billing", "Plan & billing", CreditCard], ["/studio", "Code Studio", Code2], ["/general", "General", Settings],
] as const;

export function CrmTabs({ id, studio }: { id: string; studio?: boolean }) {
  const path = usePathname();
  const base = `/app/crm/${id}`;
  return (
    <nav className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-xl bg-paper border border-line p-1 [scrollbar-width:none]">
      {TABS.filter(([href]) => studio || href !== "/studio").map(([href, label, I]) => {
        const active = href ? path.startsWith(base + href) : path === base;
        return (
          <Link key={href} href={href === "/builder" ? `/build/${id}` : base + href}
            className={clsx("inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13.5px] whitespace-nowrap transition",
              active ? "bg-white text-ink font-medium shadow-card" : "text-muted hover:text-ink hover:bg-black/[.03]")}>
            <I className={clsx("size-[15px]", active && "text-brand")} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
