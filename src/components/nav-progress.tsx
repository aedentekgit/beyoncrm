"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** A thin bar across the top while the next page loads, started by any internal link click. */
export function NavProgress() {
  const path = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page or an #anchor
      setState("loading");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // The URL changed. Finish once the page itself is in, not its loading placeholder.
  useEffect(() => {
    const placeholder = () => !!document.querySelector('[role="status"][aria-label="Loading"]');
    if (!placeholder()) { setState((s) => (s === "loading" ? "done" : s)); return; }
    const t = setInterval(() => { if (!placeholder()) { clearInterval(t); setState((s) => (s === "loading" ? "done" : s)); } }, 80);
    const stop = setTimeout(() => clearInterval(t), 15_000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [path, search]);

  useEffect(() => {
    if (state !== "done") return;
    const t = setTimeout(() => setState("idle"), 500);
    return () => clearTimeout(t);
  }, [state]);

  if (state === "idle") return null;
  return <div className="nav-bar" data-state={state} aria-hidden />;
}
