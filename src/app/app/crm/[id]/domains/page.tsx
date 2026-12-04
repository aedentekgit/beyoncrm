import { Globe, ShieldCheck, RefreshCw, Trash2, Link2 } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { CNAME_TARGET, PLATFORM_DOMAIN } from "@/lib/crm";
import { plan } from "@/lib/plans";
import { Badge, LinkButton, Notice } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { addDomain, removeDomain, verifyDomain } from "../../../actions";

export const metadata = { title: "Domains" };

export default async function Domains({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm } = await requireCrmOwner(id);
  const allowed = plan(crm.plan).customDomain;
  return (
    <div className="space-y-6 max-w-4xl">
      <section className="card p-6">
        <div className="flex items-center gap-2 font-semibold"><Link2 className="size-4 text-brand" /> Free link</div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <code className="font-mono text-[14px] bg-paper border border-line rounded-lg px-3 py-2">https://{crm.slug}.{PLATFORM_DOMAIN}</code>
          <Badge tone="mint"><ShieldCheck className="size-3" /> SSL</Badge>
        </div>
      </section>

      <section className="card p-6">
        <div className="flex items-center gap-2 font-semibold"><Globe className="size-4 text-brand" /> Custom domains</div>
        <p className="text-sm text-muted mt-1 mb-5">Use a subdomain you own, like <span className="font-mono">crm.yourcompany.com</span>. We issue and renew the SSL certificate once DNS checks pass.</p>
        {!allowed ? (
          <Notice tone="amber">Custom domains start on the Starter plan. <LinkButton href={`/app/crm/${crm.id}/billing`} variant="secondary" size="sm" className="ml-2">See plans</LinkButton></Notice>
        ) : (
          <ActionForm action={addDomain} hidden={{ crmId: crm.id }} submit="Add domain" inline>
            <input name="host" className="field !w-80" placeholder="crm.yourcompany.com" required />
          </ActionForm>
        )}

        <div className="mt-6 space-y-4">
          {crm.domains.map((d) => (
            <div key={d.host} className="rounded-xl border border-line">
              <div className="px-4 py-3 flex flex-wrap items-center gap-3 border-b border-line">
                <span className="font-mono text-[14px] font-medium">{d.host}</span>
                {d.status === "verified" ? <Badge tone="mint">● Live</Badge> : <Badge tone="amber">Waiting for DNS</Badge>}
                <div className="ml-auto flex gap-2">
                  {d.status !== "verified" && <form action={verifyDomain.bind(null, crm.id, d.host)}><Submit><RefreshCw className="size-3.5" /> Check now</Submit></form>}
                  <form action={removeDomain.bind(null, crm.id, d.host)}><Submit variant="ghost"><Trash2 className="size-3.5" /> Remove</Submit></form>
                </div>
              </div>
              {d.status !== "verified" && (
                <div className="p-4">
                  <p className="text-sm text-ink-2 mb-3">At your DNS provider (GoDaddy, Cloudflare, Namecheap…), add these two records:</p>
                  <div className="rounded-lg border border-line overflow-x-auto font-mono text-[13px]">
                    <div className="grid grid-cols-[80px_minmax(160px,1fr)_minmax(200px,1.4fr)] bg-paper px-3 py-2 text-[11px] uppercase tracking-wider text-faint"><span>Type</span><span>Name</span><span>Value</span></div>
                    <div className="grid grid-cols-[80px_minmax(160px,1fr)_minmax(200px,1.4fr)] px-3 py-2.5 border-t border-line"><span>CNAME</span><span>{d.host}</span><span className="text-brand select-all">{CNAME_TARGET}</span></div>
                    <div className="grid grid-cols-[80px_minmax(160px,1fr)_minmax(200px,1.4fr)] px-3 py-2.5 border-t border-line"><span>TXT</span><span>_beyoncrm.{d.host}</span><span className="select-all break-all">{d.token}</span></div>
                  </div>
                  {d.lastError && <p className="text-[13px] text-amber mt-3">Last check: {d.lastError}. DNS changes can take up to an hour.</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
