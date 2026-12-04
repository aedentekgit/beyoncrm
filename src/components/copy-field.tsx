"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** A read-only value with a copy button (links, embed codes, API keys). */
export function CopyField({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined);
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="w-14 shrink-0 text-[12px] text-muted">{label}</span>
      <input readOnly value={value} aria-label={label} onFocus={(e) => e.currentTarget.select()}
        className={`field !h-8 flex-1 min-w-0 !text-[12.5px] !bg-paper ${mono ? "font-mono" : ""}`} />
      <button type="button" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}
        className="h-8 px-2.5 rounded-lg border border-line bg-white text-[12.5px] inline-flex items-center gap-1 hover:bg-paper cursor-pointer shrink-0">
        {copied ? <><Check className="size-3.5 text-mint" /> Copied</> : <><Copy className="size-3.5" /> Copy</>}
      </button>
    </div>
  );
}
