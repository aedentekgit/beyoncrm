"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { AlertTriangle, HelpCircle, X } from "lucide-react";

export interface ConfirmOptions {
  title: string;
  /** Plain sentence(s) under the title: what will happen, and whether it can be undone. */
  body?: string;
  /** The action word on the button, e.g. "Delete" or "Sign out". Default "Confirm". */
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" for destructive actions (red button and icon). Default "danger". */
  tone?: "danger" | "default";
  /** Optional list under the body, e.g. the changes about to go live. `warn` items are highlighted. */
  items?: { text: string; warn?: boolean }[];
}

type Request = ConfirmOptions & { resolve: (ok: boolean) => void };

let show: ((r: Request) => void) | null = null;

/**
 * An in-app replacement for window.confirm(): `if (await confirmDialog({...})) doIt()`.
 * Needs <ConfirmHost /> mounted once (it is, in the root layout).
 */
export function confirmDialog(opts: ConfirmOptions | string): Promise<boolean> {
  const o = typeof opts === "string" ? { title: opts } : opts;
  return new Promise((resolve) => {
    if (!show) return resolve(window.confirm(o.body ? `${o.title}\n\n${o.body}` : o.title)); // host not mounted yet
    show({ ...o, resolve });
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState<Request | null>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    show = (r) => {
      opener.current = document.activeElement;
      setReq((prev) => { prev?.resolve(false); return r; });
    };
    return () => { show = null; };
  }, []);

  const close = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
    // Give focus back to whatever opened the dialog.
    (opener.current as HTMLElement | null)?.focus?.();
  };

  useEffect(() => {
    if (!req) return;
    confirmBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close(false); }
      // Keep Tab inside the dialog (it has two buttons and a close button).
      if (e.key === "Tab") {
        const items = [...document.querySelectorAll<HTMLElement>("[data-confirm-dialog] button")];
        const i = items.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [req]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!req) return null;
  const danger = req.tone !== "default";
  const Icon = danger ? AlertTriangle : HelpCircle;

  return createPortal(
    <div className="fixed inset-0 z-[200] grid place-items-center bg-ink/40 backdrop-blur-[2px] p-4 animate-[fade-in_.12s_ease-out]"
      onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
      <div data-confirm-dialog role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby={req.body ? "confirm-body" : undefined}
        className={clsx("w-full rounded-2xl bg-white p-6 shadow-pop animate-[pop-in_.14s_ease-out]", req.items?.length ? "max-w-[520px]" : "max-w-[420px]")}>
        <div className="flex items-start gap-3.5">
          <span className={clsx("size-10 shrink-0 rounded-full grid place-items-center", danger ? "bg-coral-soft text-coral" : "bg-brand-soft text-brand")}>
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1 pt-1.5">
            <h2 id="confirm-title" className="text-[16.5px] font-semibold tracking-tight text-ink leading-snug">{req.title}</h2>
            {req.body && <p id="confirm-body" className="mt-1.5 text-[14px] text-muted leading-relaxed">{req.body}</p>}
            {req.items && req.items.length > 0 && (
              <ul className="mt-3 max-h-[min(50vh,320px)] overflow-y-auto space-y-1.5 pr-1">
                {req.items.map((it, i) => (
                  <li key={i} className={clsx("flex items-start gap-2 text-[13px] leading-snug rounded-lg px-2.5 py-1.5", it.warn ? "bg-amber-soft text-ink" : "bg-paper text-ink-2")}>
                    {it.warn ? <AlertTriangle className="size-3.5 mt-[2px] shrink-0 text-amber" /> : <span className="size-1.5 mt-[6px] shrink-0 rounded-full bg-faint" />}
                    <span>{it.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button type="button" onClick={() => close(false)} aria-label="Close" className="-mt-1 -mr-1 size-8 grid place-items-center rounded-lg text-muted hover:bg-paper cursor-pointer">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" onClick={() => close(false)}
            className="h-10 px-4 rounded-full border border-line-strong text-sm font-medium text-ink hover:bg-paper cursor-pointer">
            {req.cancelLabel ?? "Cancel"}
          </button>
          <button ref={confirmBtn} type="button" onClick={() => close(true)}
            className={clsx("h-10 px-5 rounded-full text-white text-sm font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2",
              danger ? "bg-coral hover:brightness-95 focus-visible:outline-coral" : "bg-brand hover:bg-brand-ink focus-visible:outline-brand")}>
            {req.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
