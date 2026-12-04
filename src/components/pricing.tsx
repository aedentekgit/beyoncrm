import { Check } from "lucide-react";
import clsx from "clsx";
import { PLANS } from "@/lib/plans";
import { LinkButton } from "./ui";

export function PricingGrid({ dark }: { dark?: boolean }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {PLANS.map((p) => {
        const featured = p.id === "pro";
        return (
          <div
            key={p.id}
            className={clsx(
              "relative rounded-2xl p-6 flex flex-col border",
              featured ? "bg-ink text-white border-ink shadow-pop" : dark ? "bg-white/[.03] border-white/10 text-white" : "bg-white border-line",
            )}
          >
            {featured && <span className="absolute -top-3 left-6 h-6 px-2.5 rounded-full bg-brand text-white text-[12px] font-medium grid place-items-center">Most teams pick this</span>}
            <div className="text-[15px] font-semibold">{p.name}</div>
            <div className={clsx("text-sm mt-1", featured || dark ? "text-white/60" : "text-muted")}>{p.tagline}</div>
            <div className="mt-6 flex items-baseline gap-1.5">
              <span className="text-[40px] font-semibold tracking-[-0.03em]">${p.priceUsd}</span>
              <span className={clsx("text-sm", featured || dark ? "text-white/60" : "text-muted")}>/ month per CRM</span>
            </div>
            <div className={clsx("text-[12px] mt-1 font-mono", featured || dark ? "text-white/45" : "text-faint")}>
              {p.priceInr ? `₹${p.priceInr.toLocaleString("en-IN")} in India` : "Free forever"}
            </div>
            <LinkButton href={`/signup?plan=${p.id}`} variant={featured ? "light" : dark ? "light" : "primary"} className="mt-6 w-full">
              {p.id === "free" ? "Start building" : `Choose ${p.name}`}
            </LinkButton>
            <ul className="mt-6 space-y-2.5 text-[14px]">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <Check className={clsx("size-4 mt-0.5 shrink-0", featured ? "text-[#8ea2ff]" : "text-brand")} />
                  <span className={featured || dark ? "text-white/85" : "text-ink-2"}>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
