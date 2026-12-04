"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Bell, CreditCard, Database, KeyRound, SlidersHorizontal, UserRound } from "lucide-react";

const TABS = [
  ["", "Profile", UserRound],
  ["/security", "Password & security", KeyRound],
  ["/notifications", "Notifications", Bell],
  ["/preferences", "Preferences", SlidersHorizontal],
  ["/billing", "Billing", CreditCard],
  ["/account", "Data & account", Database],
] as const;

export function SettingsTabs() {
  const path = usePathname();
  const base = "/app/settings";
  const nav = useRef<HTMLElement>(null);
  // On phones the tabs scroll sideways: keep the open one in view.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && nav.current) { nav.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" }); }
  }, [path]);
  return (
    <nav ref={nav} aria-label="Settings" className="relative flex md:flex-col gap-0.5 overflow-x-auto [scrollbar-width:none] -mx-1 px-1 md:mx-0 md:px-0">
      {TABS.map(([href, label, I]) => {
        const active = href ? path.startsWith(base + href) : path === base;
        return (
          <Link key={href} href={base + href} aria-current={active ? "page" : undefined}
            className={clsx("inline-flex items-center gap-2.5 h-9 px-3 rounded-lg text-[14px] whitespace-nowrap transition",
              active ? "bg-white text-ink font-medium shadow-card" : "text-muted hover:text-ink hover:bg-black/[.04]")}>
            <I className={clsx("size-4 shrink-0", active && "text-brand")} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
