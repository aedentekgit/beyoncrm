import Link from "next/link";
import { ExternalLink, FileInput, Pause, Play, Trash2 } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { teamMembers } from "@/lib/crm";
import { formFields } from "@/lib/forms";
import { Badge, Empty, Notice } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { CopyField } from "@/components/copy-field";
import { FormBuilderFields } from "@/components/form-builder-fields";
import { appUrl } from "@/lib/mail";
import { createForm, deleteForm, toggleForm } from "./actions";

export const metadata = { title: "Web forms" };

export default async function Forms({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm, user } = await requireCrmOwner(id);
  const forms = crm.forms ?? [];
  const origin = await appUrl();
  const team = teamMembers(crm);
  const modules = crm.schema.modules.map((m) => ({ key: m.key, name: m.name, fields: formFields(m).map((f) => ({ key: f.key, label: f.label, required: f.required })) })).filter((m) => m.fields.length);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
      <div className="space-y-6 min-w-0">
        {crm.status !== "live" && <Notice tone="amber">Forms start taking entries once this CRM is published.</Notice>}
        <section className="card">
          <div className="px-6 py-4 border-b border-line flex items-center gap-2"><h2 className="font-semibold">Forms</h2><span className="text-sm text-muted">{forms.length}</span></div>
          {forms.length === 0 ? (
            <div className="p-6"><Empty icon={<FileInput className="size-5" />} title="No forms yet" body="Create a form below and put it on your website. Each entry becomes a record in your CRM." /></div>
          ) : (
            <ul className="divide-y divide-line">
              {forms.map((f) => {
                const mod = crm.schema.modules.find((m) => m.key === f.module);
                const url = `${origin}/f/${f.id}`;
                return (
                  <li key={f.id} className="px-6 py-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{f.title}</span>
                      <Badge tone={f.enabled ? "mint" : "neutral"}>{f.enabled ? "On" : "Paused"}</Badge>
                      <Badge tone="neutral">{mod?.name ?? f.module}</Badge>
                      <span className="text-[12.5px] text-faint">{f.submissions ?? 0} entr{f.submissions === 1 ? "y" : "ies"}</span>
                      <div className="ml-auto flex gap-1">
                        <Link href={`/f/${f.id}`} target="_blank" className="h-8 px-2.5 rounded-lg text-[13px] text-ink-2 inline-flex items-center gap-1.5 hover:bg-paper"><ExternalLink className="size-3.5" /> Open</Link>
                        <form action={toggleForm.bind(null, crm.id, f.id)}><Submit variant="ghost">{f.enabled ? <><Pause className="size-3.5" /> Pause</> : <><Play className="size-3.5" /> Turn on</>}</Submit></form>
                        <form action={deleteForm.bind(null, crm.id, f.id)}><Submit variant="ghost" confirm={{ title: `Delete “${f.title}”?`, body: "Websites showing this form will show “not found”. Records it already created stay.", confirmLabel: "Delete" }}><Trash2 className="size-3.5" /> Delete</Submit></form>
                      </div>
                    </div>
                    <CopyField label="Link" value={url} />
                    <CopyField label="Embed" value={`<iframe src="${url}?embed=1" style="width:100%;min-height:620px;border:0" title="${f.title.replace(/"/g, "&quot;")}"></iframe>`} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        {modules.length > 0 && (
          <section className="card p-6">
            <h2 className="font-semibold">New form</h2>
            <p className="text-sm text-muted mt-1 mb-5">Share the link or paste the embed code into your website.</p>
            <ActionForm action={createForm} hidden={{ crmId: crm.id }} submit="Create form">
              <FormBuilderFields modules={modules} team={team} me={user.email.toLowerCase()} />
            </ActionForm>
          </section>
        )}
      </div>
      <aside className="card p-5 text-sm text-ink-2 space-y-3">
        <div className="font-semibold text-ink flex items-center gap-2"><FileInput className="size-4 text-brand" /> How forms work</div>
        <p>Each entry creates a record and notifies the person you pick. Automations and webhooks run as if a teammate added it.</p>
        <p>If the email or phone is already in the CRM, the entry is added as a note on that record instead of creating a duplicate.</p>
        <p>Spam protection is built in: a hidden bot trap and a limit of 10 entries per network every 15 minutes.</p>
        {crm.security.consentTracking && <p>Consent tracking is on, so forms ask for consent and record it on the record.</p>}
      </aside>
    </div>
  );
}
