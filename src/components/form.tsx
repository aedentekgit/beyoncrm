"use client";
import { useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "./ui";
import { confirmDialog, type ConfirmOptions } from "./confirm-dialog";

type S = { error?: string; ok?: string; link?: string } | undefined;

/** A server-action form that shows its own error / success line. */
export function ActionForm({
  action, children, submit, hidden, className, variant, inline, confirm,
}: {
  action: (s: S, fd: FormData) => Promise<S>;
  children?: React.ReactNode;
  submit: string;
  hidden?: Record<string, string>;
  className?: string;
  variant?: "primary" | "secondary" | "danger";
  inline?: boolean;
  /** Ask in the in-app dialog before submitting. A function gets the form, to word the question from its values. */
  confirm?: ConfirmOptions | ((form: HTMLFormElement) => ConfirmOptions);
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const confirmed = useRef(false);
  return (
    <form action={run} className={className}
      onSubmit={confirm ? (e) => {
        if (confirmed.current) { confirmed.current = false; return; }
        e.preventDefault();
        const form = e.currentTarget;
        confirmDialog(typeof confirm === "function" ? confirm(form) : confirm).then((ok) => {
          if (ok) { confirmed.current = true; form.requestSubmit(); }
        });
      } : undefined}>
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className={inline ? "flex flex-wrap gap-2 items-end" : "space-y-4"}>
        {children}
        <div className={inline ? "" : "flex items-center gap-3"}>
          <Button type="submit" disabled={pending} variant={variant}>
            {pending && <Loader2 className="size-4 animate-spin" />} {submit}
          </Button>
        </div>
      </div>
      {state?.error && <p role="alert" className="mt-3 text-sm text-coral whitespace-pre-line">{state.error}</p>}
      {state?.ok && <p role="status" className="mt-3 text-sm text-mint whitespace-pre-line">{state.ok}</p>}
      {state?.link && (
        <p className="mt-1.5 text-[13px] font-mono break-all">
          <a href={state.link} className="text-brand underline underline-offset-2">{state.link}</a>
        </p>
      )}
    </form>
  );
}

/** A bare icon submit button (e.g. a small trash icon) that asks in the in-app dialog first. */
export function IconSubmit({ children, label, confirm, className }: { children: React.ReactNode; label: string; confirm: ConfirmOptions | string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" aria-label={label} title={label} disabled={pending} className={className}
      onClick={(e) => {
        e.preventDefault();
        const btn = e.currentTarget;
        confirmDialog(confirm).then((ok) => { if (ok) btn.form?.requestSubmit(btn); });
      }}>
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : children}
    </button>
  );
}

/** Submit button. With `confirm`, it first asks in an in-app dialog and only submits on yes. */
export function Submit({ children, variant = "secondary", size = "sm", confirm, label }: {
  children: React.ReactNode; variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md"; confirm?: ConfirmOptions | string;
  /** Accessible name when the button shows only an icon. */
  label?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} disabled={pending} aria-label={label} title={label}
      onClick={confirm ? (e) => {
        e.preventDefault();
        const btn = e.currentTarget;
        // requestSubmit doesn't fire click again, so this won't ask twice.
        confirmDialog(confirm).then((ok) => { if (ok) btn.form?.requestSubmit(btn); });
      } : undefined}>
      {pending && <Loader2 className="size-3.5 animate-spin" />} {children}
    </Button>
  );
}
