import { notFound } from "next/navigation";
import { findForm, formOpen } from "@/lib/forms";
import { tracksConsent } from "@/lib/crm";
import { PublicForm } from "@/components/public-form";
import { CrmMark, logoUrl } from "@/components/crm-mark";
import { showsBranding } from "@/components/runtime-shell";
import { submitForm } from "./actions";

export async function generateMetadata({ params }: { params: Promise<{ formId: string }> }) {
  const f = findForm((await params).formId);
  return { title: f ? `${f.form.title} · ${f.crm.name}` : "Form", robots: { index: false } };
}

/** A CRM's public web form. ?embed=1 drops the page chrome for use inside an iframe. */
export default async function FormPage({ params, searchParams }: { params: Promise<{ formId: string }>; searchParams: Promise<{ embed?: string }> }) {
  const { formId } = await params;
  const embed = (await searchParams).embed === "1";
  const found = findForm(formId);
  if (!found) notFound();
  const { crm, form, mod, fields } = found;
  const open = formOpen(crm, form);
  const body = (
    <>
      {!embed && (
        <div className="flex items-center gap-2.5 mb-6">
          <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm)} className="size-9 rounded-xl text-[15px]" />
          <span className="font-semibold">{crm.name}</span>
        </div>
      )}
      <h1 className="text-[22px] font-semibold tracking-[-0.02em]">{form.title}</h1>
      {form.intro && <p className="text-sm text-muted mt-1.5 whitespace-pre-line">{form.intro}</p>}
      <div className="mt-6">
        {open ? (
          <PublicForm action={submitForm.bind(null, form.id)} submitLabel={form.submitLabel} color={crm.color}
            fields={fields.map((f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, options: f.options }))}
            consent={tracksConsent(crm, mod) ? `I agree that ${crm.name} may contact me about my enquiry.` : undefined} />
        ) : <p className="text-sm text-muted">This form isn&rsquo;t accepting entries right now.</p>}
      </div>
      {showsBranding(crm) && <p className="mt-8 text-center text-[11.5px] text-faint">Powered by BeyonCRM</p>}
    </>
  );
  if (embed) return <div className="p-5 bg-white min-h-screen">{body}</div>;
  return (
    <main className="min-h-screen bg-paper grid place-items-start sm:place-items-center px-4 py-10">
      <div className="card w-full max-w-lg mx-auto p-6 sm:p-8">{body}</div>
    </main>
  );
}
