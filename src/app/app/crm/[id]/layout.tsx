import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { PLATFORM_DOMAIN } from "@/lib/crm";
import { plan } from "@/lib/plans";
import { codeStudioOn, totalumEnabled } from "@/lib/totalum";
import { Badge, buttonClass } from "@/components/ui";
import { CrmTabs } from "@/components/crm-tabs";
import { CrmMark, logoUrl } from "@/components/crm-mark";

export default async function CrmLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm } = await requireCrmOwner(id);
  const host = crm.domains.find((d) => d.status === "verified")?.host ?? `${crm.slug}.${PLATFORM_DOMAIN}`;
  return (
    <div>
      {crm.suspended && (
        <div role="alert" className="bg-coral-soft text-coral border-b border-coral/25 text-[13.5px] text-center px-4 py-2.5">
          This CRM is suspended, so your team can&rsquo;t open it. Contact BeyonCRM support to restore it.
        </div>
      )}
      <div className="border-b border-line bg-[radial-gradient(ellipse_60%_120%_at_50%_0%,#ecf0ff_0%,rgba(255,255,255,0)_75%)]">
        <div className="page-w pt-6 pb-4">
          <nav className="flex items-center gap-1 text-[13px] text-muted mb-4">
            <Link href="/app" className="hover:text-ink">Home</Link>
            <ChevronRight className="size-3.5 text-faint" />
            <Link href="/app/crms" className="hover:text-ink">All CRMs</Link>
            <ChevronRight className="size-3.5 text-faint" />
            <span className="text-ink-2 truncate">{crm.name}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-4">
            <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm)} className="size-12 rounded-2xl text-[20px] shadow-[0_8px_20px_-8px_rgba(11,13,18,.35)]" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] sm:text-[28px] leading-tight font-bold tracking-[-0.03em] text-[#0e1446] truncate">{crm.name}</h1>
                {crm.status === "live" ? <Badge tone="mint">● Live</Badge> : <Badge tone="amber">Draft</Badge>}
                <Badge tone="brand">{plan(crm.plan).name}</Badge>
              </div>
              <a href={`https://${host}`} target="_blank" rel="noreferrer" className="text-[13px] font-mono text-muted hover:text-brand">{host}</a>
            </div>
            <Link href={`/s/${crm.slug}`} target="_blank" className={buttonClass("secondary", "sm", "ml-auto rounded-full")}>
              Open CRM <ExternalLink className="size-3.5" />
            </Link>
          </div>
          <div className="mt-5"><CrmTabs id={crm.id} studio={codeStudioOn() || (totalumEnabled() && !!(crm.studio?.length || crm.totalum))} /></div>
        </div>
      </div>
      <div className="page-w py-8">{children}</div>
    </div>
  );
}
