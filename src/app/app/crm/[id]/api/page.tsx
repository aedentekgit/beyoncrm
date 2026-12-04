import Link from "next/link";
import { KeyRound, Pause, Play, Send, Trash2, Webhook } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { plan } from "@/lib/plans";
import { appUrl } from "@/lib/mail";
import { Badge, Empty, Notice } from "@/components/ui";
import { Submit } from "@/components/form";
import { SecretForm } from "@/components/secret-form";
import { ago } from "@/components/crm-card";
import { addWebhook, createKey, deleteWebhook, revokeKey, testWebhook, toggleWebhook } from "./actions";

export const metadata = { title: "API & webhooks" };

export default async function Api({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm } = await requireCrmOwner(id);
  const allowed = plan(crm.plan).api;
  const keys = crm.apiKeys ?? [];
  const hooks = crm.webhooks ?? [];
  const origin = await appUrl();
  const mod = (crm.published ?? crm.schema).modules[0]?.key ?? "leads";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
      <div className="space-y-6 min-w-0">
        {!allowed && (
          <Notice tone="amber">The REST API and webhooks come with the Pro plan. <Link href={`/app/crm/${crm.id}/billing`} className="underline">See plans</Link></Notice>
        )}
        {allowed && crm.status !== "live" && <Notice tone="amber">Publish this CRM before calling the API.</Notice>}

        <section className="card">
          <div className="px-6 py-4 border-b border-line flex items-center gap-2"><KeyRound className="size-4 text-brand" /><h2 className="font-semibold">API keys</h2></div>
          {keys.length === 0 ? <div className="p-6"><Empty icon={<KeyRound className="size-5" />} title="No API keys" body="Create a key to read and write this CRM's records from your own code, Zapier or Make." /></div> : (
            <ul className="divide-y divide-line">
              {keys.map((k) => (
                <li key={k.id} className="px-6 py-3.5 flex flex-wrap items-center gap-3">
                  <span className="font-medium">{k.name}</span>
                  <code className="text-[12.5px] text-muted">{k.prefix}…</code>
                  <span className="text-[12.5px] text-faint">{k.lastUsedAt ? `Used ${ago(k.lastUsedAt)}` : "Never used"}</span>
                  <form action={revokeKey.bind(null, crm.id, k.id)} className="ml-auto"><Submit variant="ghost" confirm={{ title: `Revoke “${k.name}”?`, body: "Apps using this key stop working straight away.", confirmLabel: "Revoke" }}><Trash2 className="size-3.5" /> Revoke</Submit></form>
                </li>
              ))}
            </ul>
          )}
          {allowed && (
            <div className="px-6 py-4 border-t border-line">
              <SecretForm action={createKey} hidden={{ crmId: crm.id }} submit="Create key" secretLabel="Key">
                <input name="name" maxLength={40} placeholder="Name, e.g. Website" className="field sm:!w-64" aria-label="Key name" />
              </SecretForm>
            </div>
          )}
        </section>

        <section className="card">
          <div className="px-6 py-4 border-b border-line flex items-center gap-2"><Webhook className="size-4 text-brand" /><h2 className="font-semibold">Webhooks</h2></div>
          {hooks.length === 0 ? <div className="p-6"><Empty icon={<Webhook className="size-5" />} title="No webhooks" body="Get a POST request at your URL whenever a record is created, changed or deleted." /></div> : (
            <ul className="divide-y divide-line">
              {hooks.map((h) => (
                <li key={h.id} className="px-6 py-3.5 flex flex-wrap items-center gap-2">
                  <code className="text-[13px] truncate max-w-full">{h.url}</code>
                  <Badge tone={h.enabled ? "mint" : "neutral"}>{h.enabled ? "On" : "Paused"}</Badge>
                  <span className="text-[12.5px] text-muted">{h.events.join(", ")}</span>
                  {h.lastAt && <Badge tone={typeof h.lastStatus === "number" && h.lastStatus < 300 ? "mint" : "coral"}>{h.lastStatus === "error" ? "Failed" : h.lastStatus} · {ago(h.lastAt)}</Badge>}
                  <div className="ml-auto flex gap-1">
                    <form action={testWebhook.bind(null, crm.id, h.id)}><Submit variant="ghost"><Send className="size-3.5" /> Test</Submit></form>
                    <form action={toggleWebhook.bind(null, crm.id, h.id)}><Submit variant="ghost">{h.enabled ? <><Pause className="size-3.5" /> Pause</> : <><Play className="size-3.5" /> Turn on</>}</Submit></form>
                    <form action={deleteWebhook.bind(null, crm.id, h.id)}><Submit variant="ghost" confirm={{ title: "Delete this webhook?", body: h.url, confirmLabel: "Delete" }}><Trash2 className="size-3.5" /> Delete</Submit></form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {allowed && (
            <div className="px-6 py-4 border-t border-line">
              <SecretForm action={addWebhook} hidden={{ crmId: crm.id }} submit="Add webhook" secretLabel="Secret">
                <input name="url" type="url" required placeholder="https://example.com/hooks/crm" className="field !w-80 max-w-full" aria-label="Webhook URL" />
                <div className="flex flex-wrap gap-1.5 w-full">
                  {["record.created", "record.updated", "record.deleted"].map((e) => (
                    <label key={e} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line bg-white text-[12.5px] font-mono cursor-pointer">
                      <input type="checkbox" name="events" value={e} defaultChecked className="size-3.5 accent-[#3355ff]" /> {e}
                    </label>
                  ))}
                </div>
              </SecretForm>
            </div>
          )}
        </section>
      </div>

      <aside className="card p-5 text-sm text-ink-2 space-y-3">
        <div className="font-semibold text-ink">Quick start</div>
        <p>Send the key in the <code>Authorization</code> header. Each key can make {120} requests a minute.</p>
        <pre className="text-[11.5px] leading-relaxed bg-paper border border-line rounded-lg p-3 overflow-x-auto">{`curl ${origin}/api/v1/modules \\
  -H "Authorization: Bearer bcrm_…"

curl ${origin}/api/v1/records/${mod} \\
  -H "Authorization: Bearer bcrm_…"

curl -X POST ${origin}/api/v1/records/${mod} \\
  -H "Authorization: Bearer bcrm_…" \\
  -H "Content-Type: application/json" \\
  -d '{"data":{"name":"Asha Rao"}}'`}</pre>
        <p className="text-muted">Records: <code>GET</code>, <code>POST</code>, <code>PATCH</code> and <code>DELETE</code> on <code>/api/v1/records/&lt;module&gt;[/&lt;id&gt;]</code>. Set <code>_owner</code> to a teammate&rsquo;s email to assign a record.</p>
        <p className="text-muted">Webhooks are signed: compare <code>X-BeyonCRM-Signature</code> with <code>sha256=</code> + HMAC-SHA256 of the raw body using your secret.</p>
      </aside>
    </div>
  );
}
