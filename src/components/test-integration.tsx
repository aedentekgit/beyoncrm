"use client";
import { useState, useTransition } from "react";
import clsx from "clsx";
import { CheckCircle2, CircleAlert, Loader2, PlugZap } from "lucide-react";

/** "Test connection": a read-only call to the provider with the saved key, then the plain result. */
export function TestIntegration({ test, disabled }: { test: () => Promise<{ ok: boolean; message: string }>; disabled?: boolean }) {
  const [result, setResult] = useState<{ ok: boolean; message: string }>();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={disabled || pending} onClick={() => start(async () => setResult(await test()))}
        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border border-line-strong bg-white text-[13.5px] font-medium hover:bg-paper disabled:opacity-50 cursor-pointer">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />} Test connection
      </button>
      {result && !pending && (
        <span role="status" className={clsx("inline-flex items-start gap-1.5 text-[13px]", result.ok ? "text-mint" : "text-[#9a6200]")}>
          {result.ok ? <CheckCircle2 className="size-4 shrink-0 mt-px" /> : <CircleAlert className="size-4 shrink-0 mt-px" />}
          {result.message}
        </span>
      )}
    </div>
  );
}
