"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./ui";
import { CopyField } from "./copy-field";

type S = { error?: string; ok?: string; secret?: string } | undefined;

/** A form whose action returns a secret shown once (API keys, webhook signing secrets). */
export function SecretForm({ action, hidden, submit, children, secretLabel }: {
  action: (s: S, fd: FormData) => Promise<S>; hidden: Record<string, string>; submit: string; children: React.ReactNode; secretLabel: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <div className="space-y-3">
      <form action={run} className="flex flex-wrap items-end gap-2">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {children}
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {submit}</Button>
      </form>
      {state?.error && <p role="alert" className="text-sm text-coral">{state.error}</p>}
      {state?.secret && (
        <div role="status" className="rounded-xl border border-mint/30 bg-mint-soft p-3 space-y-2">
          <p className="text-sm text-ink-2">{state.ok}</p>
          <CopyField label={secretLabel} value={state.secret} />
        </div>
      )}
    </div>
  );
}
