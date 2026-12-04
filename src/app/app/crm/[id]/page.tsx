import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Blocks, Globe, ShieldCheck, Users, History, Boxes, Database, UserRound, Activity } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { countRecords, PLATFORM_DOMAIN, userLocale } from "@/lib/crm";
import { formatDate } from "@/lib/format";
import { plan } from "@/lib/plans";
import { read } from "@/lib/db";
import { Badge } from "@/components/ui";
import { PublishButton } from "@/components/publish-button";
import { CrmThumb } from "@/components/crm-thumb";
import { ago } from "@/components/crm-card";
import { rollback } from "../../actions";

export const metadata = { title: "Overview" };

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm, user } = await requireCrmOwner(id);
  // A Custom CRM's overview is its builder: chat, preview, versions and publish.
  if (crm.kind === "custom") redirect(`/build/${crm.id}`);
  const p = plan(crm.plan);
  const records = countRecords(crm.id);
  const dirty = JSON.stringify(crm.schema) !== JSON.stringify(crm.published);
  const sec = crm.security;
  const score = [true, sec.maskSensitive, sec.requireMfa, sec.ipAllowlist.length > 0, sec.retentionDays > 0, crm.schema.modules.some((m) => m.fields.some((f) => f.sensitive))].filter(Boolean).length;
  const recent = read().audit.filter((a) => a.crmId === crm.id).slice(-6).reverse();
  const verified = crm.domains.filter((d) => d.status === "verified");

  return (
    <div className="space-y-6">
      <div className="card overflow-hidden grid md:grid-cols-[minmax(0,300px)_1fr]">
        <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[180px] border-b md:border-b-0 md:border-r border-line">
          <CrmThumb name={crm.name} color={crm.color} schema={crm.schema} />
        </div>
        <div className="p-6 flex flex-col justify-center gap-4">
          <div>
            <div className="text-[12.5px] font-medium text-muted mb-1">{crm.status === "live" ? "Live version" : "Not published yet"}</div>
            <div className="text-[19px] font-semibold tracking-tight">
              {crm.status === "live" ? `v${crm.versions.at(-1)?.version} · published ${ago(crm.versions.at(-1)!.publishedAt)}` : "Publish to make your CRM available to your team"}
            </div>
            {dirty && crm.status === "live" && <p className="text-sm text-amber mt-1">You have unpublished changes in the builder.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PublishButton key={crm.versions.at(-1)?.version ?? 0} crmId={crm.id} live={crm.status === "live"} label={crm.status === "live" ? "Publish changes" : "Publish CRM"} />
            <Link href={`/build/${crm.id}`} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full border border-line-strong text-sm font-medium hover:bg-paper transition">
              <Blocks className="size-4" /> Open builder
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {([
          ["Modules", crm.schema.modules.length, p.limits.modules, Boxes],
          ["Records", records, p.limits.records, Database],
          ["Seats", crm.members.length + 1, p.limits.seats, UserRound],
          ["Security score", score, 6, Activity],
        ] as const).map(([k, v, max, I]) => (
          <div key={k} className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-muted">{k}</span>
              <span className="size-8 rounded-lg bg-brand-soft text-brand grid place-items-center"><I className="size-4" /></span>
            </div>
            <div className="text-[26px] font-semibold tracking-tight mt-2 tabular-nums">{v.toLocaleString()}<span className="text-[15px] text-faint font-normal"> / {max.toLocaleString()}</span></div>
            <div className="mt-3 h-1.5 rounded-full bg-paper overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (v / max) * 100)}%` }} /></div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[1.3fr_1fr] gap-6">
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
          {[
            { href: "builder", icon: Blocks, t: "Shape your data", b: "Modules, fields, pipelines" },
            { href: "domains", icon: Globe, t: verified[0]?.host ?? `${crm.slug}.${PLATFORM_DOMAIN}`, b: verified.length ? "Custom domain live" : "Connect your own domain" },
            { href: "security", icon: ShieldCheck, t: "Security & privacy", b: sec.requireMfa ? "MFA enforced" : "Review recommended settings" },
            { href: "team", icon: Users, t: "Team", b: `${crm.members.length} member${crm.members.length === 1 ? "" : "s"} invited` },
          ].map(({ href, icon: I, t, b }) => (
            <Link key={href} href={`/app/crm/${crm.id}/${href}`} className="card p-5 group hover:shadow-pop hover:-translate-y-0.5 transition">
              <span className="size-10 rounded-xl bg-brand-soft text-brand grid place-items-center"><I className="size-5" /></span>
              <div className="mt-4 font-medium truncate">{t}</div>
              <div className="text-sm text-muted flex items-center justify-between">{b}<ArrowRight className="size-4 text-faint group-hover:translate-x-0.5 transition" /></div>
            </Link>
          ))}
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 font-semibold mb-3"><History className="size-4 text-brand" /> Versions</div>
          {crm.versions.length === 0 ? <p className="text-sm text-muted">Each publish creates a version you can roll back to.</p> : (
            <ul className="divide-y divide-line text-sm">
              {crm.versions.slice(-5).reverse().map((v, i) => (
                <li key={v.version} className="py-2.5 flex items-center gap-3">
                  <span className="font-mono text-[12px] w-8">v{v.version}</span>
                  <span className="text-muted truncate flex-1">{v.restoredFrom ? `Restored v${v.restoredFrom} · ` : ""}{v.publishedBy} · {formatDate(v.publishedAt, userLocale(user))}</span>
                  {i === 0 ? <Badge tone="mint">Current</Badge> : (
                    <form action={rollback.bind(null, crm.id, v.version)}><button className="text-[13px] text-brand hover:underline cursor-pointer">Roll back</button></form>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="font-semibold mt-6 mb-2 text-sm">Recent activity</div>
          <ul className="space-y-1.5 text-[13px]">
            {recent.map((a) => <li key={a.id} className="flex justify-between gap-3"><span className="font-mono text-ink-2">{a.action}</span><span className="text-faint truncate">{a.actor}</span></li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
