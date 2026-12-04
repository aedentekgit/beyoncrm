"use client";
import { useActionState } from "react";
import { Check, Loader2, Lock } from "lucide-react";
import { Button } from "./ui";
import type { Field } from "@/lib/types";

type S = { error?: string; ok?: string; errors?: Record<string, string>; duplicate?: { title: string; href: string } } | undefined;

export function RecordForm({
  fields, values, relations, action, submit, readOnly, consent, team = [], hidden,
}: {
  fields: Field[];
  values?: Record<string, string>;
  relations: Record<string, { id: string; title: string }[]>;
  action: (s: S, fd: FormData) => Promise<S>;
  submit: string;
  readOnly?: boolean;
  /** Teammates for "Teammate" fields. */
  team?: { email: string; name: string }[];
  /** Shown when the CRM tracks consent: the record's current consent (null = none yet) and the allowed sources. */
  consent?: { current: { at: string; source: string; by: string } | null; sources: string[]; recorded?: string };
  /** Extra hidden inputs (e.g. where to go after saving). */
  hidden?: Record<string, string>;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} className="space-y-4">
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <fieldset disabled={readOnly} className="grid sm:grid-cols-2 gap-4">
        {fields.map((f) => {
          const v = values?.[f.key] ?? "";
          const wide = f.type === "longtext";
          const err = state?.errors?.[f.key];
          return (
            <div key={f.key} className={wide ? "sm:col-span-2" : ""}>
              <label id={`${f.key}-l`} className="label flex items-center gap-1.5" htmlFor={f.type === "multiselect" ? undefined : f.key}>
                {f.label}{f.required && <span className="text-coral">*</span>}
                {f.sensitive && <span title="Encrypted at rest" className="text-brand"><Lock className="size-3" /></span>}
                {f.visibleTo && <span title={f.visibleTo === "admins" ? "Only admins can see this field" : "Hidden from viewers"} className="text-[10.5px] font-medium uppercase tracking-wide text-faint">{f.visibleTo === "admins" ? "Admins only" : "Editors+"}</span>}
              </label>
              {f.type === "longtext" ? <textarea id={f.key} name={f.key} defaultValue={v} rows={4} className="field" />
                : f.type === "select" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{f.options?.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : f.type === "relation" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{(relations[f.relation!] ?? []).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
                  </select>
                ) : f.type === "multiselect" ? (
                  <div className="flex flex-wrap gap-1.5 min-h-10 items-center" role="group" aria-labelledby={`${f.key}-l`}>
                    {f.options?.map((o) => (
                      <label key={o} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line bg-white text-[13px] cursor-pointer has-[:checked]:border-[var(--crm,#3355ff)] has-[:checked]:bg-[color-mix(in_srgb,var(--crm,#3355ff)_8%,white)]">
                        <input type="checkbox" name={f.key} value={o} defaultChecked={v.split(";").includes(o)} className="size-3.5 accent-[var(--crm,#3355ff)]" /> {o}
                      </label>
                    ))}
                  </div>
                ) : f.type === "rating" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}{"☆".repeat(5 - n)} ({n})</option>)}
                  </select>
                ) : f.type === "user" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{team.map((t) => <option key={t.email} value={t.email}>{t.name || t.email}</option>)}
                    {v && !team.some((t) => t.email === v) && <option value={v}>{v}</option>}
                  </select>
                ) : f.type === "checkbox" ? (
                  <input id={f.key} name={f.key} type="checkbox" defaultChecked={v === "true"} className="size-5 accent-[var(--crm,#3355ff)]" />
                ) : (
                  <input id={f.key} name={f.key} defaultValue={v} className="field"
                    type={{ email: "email", phone: "tel", number: "number", currency: "number", date: "date", url: "text", text: "text" }[f.type as string] ?? "text"}
                    step={f.type === "currency" ? "0.01" : f.type === "number" ? "any" : undefined} />
                )}
              {err && <p className="text-[12.5px] text-coral mt-1">{err}</p>}
            </div>
          );
        })}
        {consent && (
          <div className="sm:col-span-2 rounded-xl border border-line bg-paper/60 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input name="$consent" type="checkbox" defaultChecked={!!consent.current} className="size-4 accent-[var(--crm,#3355ff)]" />
              Consent to be contacted
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-muted">
              Source
              <select name="$consentSource" defaultValue={consent.current?.source ?? consent.sources[0]} className="field !h-8 !w-40 !text-[13px]">
                {consent.sources.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
            {consent.recorded && <span className="text-[12.5px] text-faint sm:ml-auto">{consent.recorded}</span>}
          </div>
        )}
      </fieldset>
      {state?.error && <p role="alert" className="text-sm text-coral">{state.error}{state.duplicate && <> See <a href={state.duplicate.href} className="underline underline-offset-2">{state.duplicate.title}</a>.</>}</p>}
      {state?.duplicate && !readOnly && (
        <label className="inline-flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" name="$allowDuplicate" className="size-4 accent-[var(--crm,#3355ff)]" /> Create it anyway
        </label>
      )}
      {!readOnly && (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {submit}</Button>
          {state?.ok && !pending && <span role="status" className="inline-flex items-center gap-1 text-sm text-mint"><Check className="size-4" /> {state.ok}</span>}
        </div>
      )}
    </form>
  );
}
