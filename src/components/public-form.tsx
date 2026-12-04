"use client";
import { useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

type S = { ok?: string; error?: string; errors?: Record<string, string> } | undefined;
type F = { key: string; label: string; type: string; required?: boolean; options?: string[] };

/** The form a visitor fills in on /f/<id> (also inside an iframe on the customer's own site). */
export function PublicForm({ action, fields, submitLabel, color, consent }: {
  action: (s: S, fd: FormData) => Promise<S>; fields: F[]; submitLabel: string; color: string; consent?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  if (state?.ok) return (
    <div role="status" className="text-center py-10">
      <CheckCircle2 className="size-10 mx-auto" style={{ color }} />
      <p className="mt-3 text-[15px] text-ink-2 whitespace-pre-line">{state.ok}</p>
    </div>
  );
  return (
    <form action={run} className="space-y-4">
      {/* Hidden from people; bots fill it in. */}
      <input type="text" name="$website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {fields.map((f) => {
        const err = state?.errors?.[f.key];
        const common = { id: f.key, name: f.key, required: f.required, "aria-invalid": !!err || undefined, className: "field" };
        return (
          <div key={f.key}>
            {f.type !== "checkbox" && <label htmlFor={f.type === "multiselect" ? undefined : f.key} className="label">{f.label}{f.required && <span className="text-coral"> *</span>}</label>}
            {f.type === "longtext" ? <textarea {...common} rows={4} />
              : f.type === "select" ? <select {...common} defaultValue=""><option value="">Choose…</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
              : f.type === "rating" ? <select {...common} defaultValue=""><option value="">Choose…</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}</select>
              : f.type === "multiselect" ? (
                <div className="flex flex-wrap gap-2" role="group" aria-label={f.label}>
                  {f.options?.map((o) => (
                    <label key={o} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line bg-white text-sm cursor-pointer">
                      <input type="checkbox" name={f.key} value={o} className="size-4" style={{ accentColor: color }} /> {o}
                    </label>
                  ))}
                </div>
              ) : f.type === "checkbox" ? (
                <label className="inline-flex items-center gap-2 text-sm text-ink-2"><input type="checkbox" name={f.key} className="size-4" style={{ accentColor: color }} /> {f.label}</label>
              ) : <input {...common} type={{ email: "email", phone: "tel", number: "number", currency: "number", date: "date", url: "url" }[f.type] ?? "text"} step={f.type === "currency" ? "0.01" : undefined} />}
            {err && <p className="text-[12.5px] text-coral mt-1">{err}</p>}
          </div>
        );
      })}
      {consent && (
        <label className="flex items-start gap-2 text-[13px] text-muted">
          <input type="checkbox" name="$consent" className="size-4 mt-0.5" style={{ accentColor: color }} /> {consent}
        </label>
      )}
      {state?.error && <p role="alert" className="text-sm text-coral">{state.error}</p>}
      <button type="submit" disabled={pending} className="w-full h-11 rounded-xl text-white font-medium inline-flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer" style={{ background: color }}>
        {pending && <Loader2 className="size-4 animate-spin" />} {submitLabel}
      </button>
    </form>
  );
}
