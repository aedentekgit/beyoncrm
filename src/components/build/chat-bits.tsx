"use client";
import clsx from "clsx";
import { ArrowUp, Sparkles } from "lucide-react";

export function Composer({ value, onChange, onSend, disabled, placeholder, rows = 2, hint }: {
  value: string; onChange: (v: string) => void; onSend: () => void; disabled?: boolean; placeholder: string; rows?: number; hint?: string;
}) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(); }}
      className="rounded-2xl border border-line-strong bg-white shadow-[0_4px_14px_-8px_rgba(15,23,42,.18)] focus-within:border-brand/50 focus-within:ring-4 focus-within:ring-brand/10 transition">
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} maxLength={4000} disabled={disabled} placeholder={placeholder} aria-label="Message"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); } }}
        className="block w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-[14.5px] leading-relaxed outline-none placeholder:text-faint disabled:opacity-60" />
      <div className="flex items-center gap-2 px-2.5 pb-2.5">
        <span className="text-[11.5px] text-faint">{hint ?? <span className="max-sm:hidden"><kbd className="font-sans px-1 rounded border border-line bg-paper">Enter</kbd> to send · <kbd className="font-sans px-1 rounded border border-line bg-paper">Shift</kbd>+<kbd className="font-sans px-1 rounded border border-line bg-paper">Enter</kbd> new line</span>}</span>
        <button type="submit" disabled={disabled || !value.trim()} aria-label="Send"
          className="ml-auto size-8 rounded-full bg-brand text-white grid place-items-center shadow-[0_2px_6px_-1px_rgba(51,85,255,.5)] hover:bg-brand-ink transition disabled:bg-black/10 disabled:text-black/35 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer">
          <ArrowUp className="size-4" />
        </button>
      </div>
    </form>
  );
}

export function Bot({ children, tone }: { children: React.ReactNode; tone?: "upgrade" | "error" | "live" }) {
  return (
    <div className="flex gap-2.5">
      <span className="size-7 shrink-0 rounded-lg bg-gradient-to-br from-brand to-[#7b61ff] text-white grid place-items-center shadow-[0_4px_10px_-4px_rgba(51,85,255,.6)]"><Sparkles className="size-3.5" /></span>
      <div className={clsx("min-w-0 text-[14px] leading-relaxed pt-0.5 whitespace-pre-wrap",
        tone === "upgrade" && "rounded-xl border border-amber/30 bg-amber-soft/60 px-3 py-2.5 text-[#5c3e00]",
        tone === "error" && "rounded-xl border border-coral/25 bg-coral-soft/60 px-3 py-2.5 text-coral",
        tone === "live" && "rounded-xl border border-mint/25 bg-mint-soft/70 px-3 py-2.5 text-[#0b5a3c]")}>
        {children}
      </div>
    </div>
  );
}

export function User({ children }: { children: React.ReactNode }) {
  return <div className="flex justify-end"><div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-soft/70 border border-brand/10 text-ink px-3.5 py-2 text-[14px] leading-relaxed whitespace-pre-wrap">{children}</div></div>;
}
