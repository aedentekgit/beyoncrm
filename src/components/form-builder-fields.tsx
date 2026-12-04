"use client";
import { useState } from "react";

type M = { key: string; name: string; fields: { key: string; label: string; required?: boolean }[] };

/** Module picker and field checkboxes of the "New form" form. */
export function FormBuilderFields({ modules, team, me }: { modules: M[]; team: { email: string; name: string }[]; me: string }) {
  const [mk, setMk] = useState(modules[0]?.key ?? "");
  const mod = modules.find((m) => m.key === mk);
  return (
    <div className="space-y-4 @container">
      <div className="grid @md:grid-cols-2 gap-4">
        <label className="block"><span className="label">Form title</span><input name="title" maxLength={80} className="field" placeholder="e.g. Get a quote" /></label>
        <label className="block"><span className="label">Adds records to</span>
          <select name="module" className="field" value={mk} onChange={(e) => setMk(e.target.value)}>
            {modules.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
          </select>
        </label>
      </div>
      <label className="block"><span className="label">Intro <span className="text-faint font-normal">(optional)</span></span><textarea name="intro" rows={2} maxLength={400} className="field" placeholder="Tell us what you need and we'll reply within a day." /></label>
      <fieldset>
        <legend className="label">Fields to ask for</legend>
        <div className="flex flex-wrap gap-1.5" key={mk}>
          {mod?.fields.map((f, i) => (
            <label key={f.key} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line bg-white text-[13px] cursor-pointer has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="checkbox" name="fields" value={f.key} defaultChecked={i < 4 || f.required} className="size-3.5 accent-[#3355ff]" /> {f.label}{f.required && <span className="text-coral">*</span>}
            </label>
          ))}
        </div>
        <p className="text-[12.5px] text-muted mt-1.5">Links to other records and teammate fields can&rsquo;t go on a public form.</p>
      </fieldset>
      <div className="grid @md:grid-cols-3 gap-4">
        <label className="block"><span className="label">Button</span><input name="submitLabel" maxLength={40} className="field" placeholder="Send" /></label>
        <label className="block @md:col-span-2"><span className="label">New entries go to</span>
          <select name="owner" className="field" defaultValue={me}>{team.map((t) => <option key={t.email} value={t.email}>{t.name}</option>)}</select>
        </label>
      </div>
      <label className="block"><span className="label">Thank-you message</span><input name="successMessage" maxLength={300} className="field" placeholder="Thanks! We'll be in touch soon." /></label>
    </div>
  );
}
