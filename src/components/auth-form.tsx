"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./ui";
import type { FormState } from "@/app/(auth)/actions";

export function AuthForm({
  action, fields, submit, next, hidden, aside,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  fields: { name: string; label: string; type?: string; placeholder?: string; autoComplete?: string; inputMode?: "numeric"; minLength?: number }[];
  submit: string;
  next?: string;
  hidden?: Record<string, string>;
  /** Shown under the fields, e.g. a "Forgot password?" link. */
  aside?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <div key={f.name}>
          <label className="label" htmlFor={f.name}>{f.label}</label>
          <input id={f.name} name={f.name} type={f.type || "text"} placeholder={f.placeholder} autoComplete={f.autoComplete}
            inputMode={f.inputMode} minLength={f.minLength} required className="field" />
        </div>
      ))}
      {aside}
      {state?.error && <p role="alert" className="text-sm text-coral">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-mint">{state.ok}</p>}
      {state?.devLink && (
        <p className="text-[12.5px] rounded-lg border border-amber/30 bg-amber-soft text-[#7a5200] px-3 py-2 break-all">
          Development: email isn&rsquo;t configured, so here is the link that would have been sent.{" "}
          <a href={state.devLink} className="underline font-medium">Open link</a>
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending && <Loader2 className="size-4 animate-spin" />} {submit}
      </Button>
    </form>
  );
}
