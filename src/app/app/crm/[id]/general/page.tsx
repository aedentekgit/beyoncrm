import { Globe2, Info, Link2, TriangleAlert, UserCog } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { crmLocale, PLATFORM_DOMAIN } from "@/lib/crm";
import { read } from "@/lib/db";
import { CURRENCIES, DATE_FORMATS, formatDay, formatMoney } from "@/lib/format";
import { Notice } from "@/components/ui";
import { ActionForm } from "@/components/form";
import { Section } from "@/components/settings-section";
import { TimeZoneSelect } from "@/components/time-zone-select";
import { changeSlug, deleteCrmForm, saveCrmDetails, saveCrmLocale, transferOwnership } from "../../../actions";

export const metadata = { title: "General" };

export default async function General({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, crm } = await requireCrmOwner(id);
  const owner = crm.ownerId === user.id;
  const loc = crmLocale(crm);
  const users = new Set(read().users.map((u) => u.email.toLowerCase()));
  const candidates = crm.members.filter((m) => users.has(m.email.toLowerCase()));

  return (
    <div className="max-w-3xl space-y-6">
      <Section title="Details" icon={<Info />}>
        <ActionForm action={saveCrmDetails} hidden={{ crmId: crm.id }} submit="Save details">
          <div>
            <label className="label" htmlFor="name">CRM name</label>
            <input id="name" name="name" defaultValue={crm.name} required maxLength={60} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="description">Description <span className="text-faint font-normal">(only you and admins see this)</span></label>
            <textarea id="description" name="description" defaultValue={crm.description} rows={2} maxLength={280} className="field" />
          </div>
        </ActionForm>
      </Section>

      <Section title="Link" icon={<Link2 />}
        description={<>Your team opens the CRM at <span className="font-mono text-ink-2">{crm.slug}.{PLATFORM_DOMAIN}</span>. Custom domains (Domains tab) aren&rsquo;t affected by this.</>}>
        <ActionForm action={changeSlug} hidden={{ crmId: crm.id }} submit="Change link" variant="secondary"
          confirm={{ title: "Change the CRM's link?", body: "The old link stops working straight away, including bookmarks your team saved. Share the new link with them.", confirmLabel: "Change link" }}>
          <div className="flex items-center rounded-[10px] border border-line-strong bg-white overflow-hidden focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10 max-w-md">
            <input name="slug" defaultValue={crm.slug} required minLength={3} maxLength={40} pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" aria-label="Link name"
              className="flex-1 min-w-0 h-10 px-3 text-sm font-mono outline-none" />
            <span className="px-3 h-10 grid place-items-center bg-paper border-l border-line text-[13px] text-muted font-mono">.{PLATFORM_DOMAIN}</span>
          </div>
          <p className="text-[12.5px] text-muted">Lower-case letters, numbers and dashes.</p>
        </ActionForm>
      </Section>

      <Section title="Currency, dates and time zone" icon={<Globe2 />}
        description="What the whole team sees in this CRM: money fields, pipeline totals, dates and task due dates.">
        <ActionForm action={saveCrmLocale} hidden={{ crmId: crm.id }} submit="Save regional settings">
          <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-3 gap-3">
            <div>
              <label className="label" htmlFor="currency">Currency</label>
              <select id="currency" name="currency" defaultValue={loc.currency} className="field">
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="dateFormat">Date format</label>
              <select id="dateFormat" name="dateFormat" defaultValue={loc.dateFormat} className="field">
                {DATE_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="timeZone">Time zone</label>
              <TimeZoneSelect id="timeZone" name="timeZone" saved={crm.locale?.timeZone} className="field" />
            </div>
          </div>
          <p className="text-[12.5px] text-muted">
            Currently: <span className="font-mono text-ink-2">{formatMoney(1250000, loc.currency)}</span> · <span className="font-mono text-ink-2">{formatDay("2026-03-09", loc.dateFormat)}</span>.
            Changing the currency changes the symbol only; amounts aren&rsquo;t converted.
          </p>
        </ActionForm>
      </Section>

      {owner && (
        <Section title="Transfer ownership" icon={<UserCog />}
          description="Give this CRM to a teammate. They take over the plan, billing, domains and team, and you stay on as an admin.">
          {candidates.length === 0 ? (
            <p className="text-sm text-muted">Add the person in the Team tab first. They need to have signed up with that email.</p>
          ) : (
            <ActionForm action={transferOwnership} hidden={{ crmId: crm.id }} submit="Transfer ownership" variant="secondary" inline
              confirm={{ title: `Transfer ${crm.name}?`, body: "The new owner controls the plan, billing, domains, security and team, and can remove you. Only they can give it back.", confirmLabel: "Transfer" }}>
              <div className="min-w-[260px] flex-1">
                <label className="label" htmlFor="new-owner">New owner</label>
                <select id="new-owner" name="email" required defaultValue="" className="field">
                  <option value="" disabled>Choose a teammate</option>
                  {candidates.map((m) => <option key={m.email} value={m.email}>{m.email} ({m.role})</option>)}
                </select>
              </div>
            </ActionForm>
          )}
        </Section>
      )}

      {owner ? (
        <section className="card p-6 border-coral/30">
          <div className="flex items-center gap-2.5"><TriangleAlert className="size-[18px] text-coral" /><h2 className="font-semibold">Delete this CRM</h2></div>
          <p className="text-sm text-muted mt-1">Deletes every record, note, task, file and its audit log. The link and any custom domains stop working for your whole team. This can&rsquo;t be undone. Download an export from the Security tab first if you need the data.</p>
          <ActionForm action={deleteCrmForm} hidden={{ crmId: crm.id }} submit="Delete forever" variant="danger" inline className="mt-5">
            <div className="min-w-[260px] flex-1">
              <label className="label" htmlFor="confirm-delete">Type <span className="font-mono text-ink">{crm.name}</span> to confirm</label>
              <input id="confirm-delete" name="confirm" required autoComplete="off" className="field" />
            </div>
          </ActionForm>
        </section>
      ) : (
        <Notice tone="brand">Only the owner can transfer or delete this CRM.</Notice>
      )}
    </div>
  );
}
