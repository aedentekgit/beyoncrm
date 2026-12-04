import Link from "next/link";
import { ChevronRight, LayoutGrid, Plus, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { countRecords, crmHref, crmsFor } from "@/lib/crm";
import { TEMPLATES } from "@/lib/templates";
import { aiAvailable } from "@/lib/ai";
import { PromptBuilder } from "@/components/prompt-builder";
import { CrmCard } from "@/components/crm-card";
import { TemplateGallery, type GalleryTemplate } from "@/components/template-gallery";

export const metadata = { title: "Home" };

export default async function Home() {
  const user = await requireUser();
  const crms = [...crmsFor(user)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const recent = crms.slice(0, 3);
  const templates: GalleryTemplate[] = TEMPLATES.map((t) => ({
    id: t.id, name: t.name, color: t.color, icon: t.icon, audience: t.audience, category: t.category, schema: t.build(),
  }));

  return (
    <div className="bg-[radial-gradient(ellipse_75%_420px_at_50%_0%,#eef1ff_0%,rgba(255,255,255,0)_100%)]">
      <section id="build" className="page-w pt-10 sm:pt-20 pb-12 sm:pb-16 scroll-mt-14">
        <div className="max-w-[760px] mx-auto text-center">
          <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full border border-brand/20 bg-white/80 text-[12.5px] font-medium text-brand-ink shadow-[0_1px_2px_rgba(29,58,216,.08)]">
            <Sparkles className="size-3.5" /> AI CRM builder
          </span>
          <h1 className="mt-4 text-[30px] sm:text-[44px] leading-[1.08] font-semibold tracking-[-0.03em] text-ink text-balance">
            What can <span className="text-brand">BeyonCRM</span> build for you?
          </h1>
          <p className="mt-3 sm:mt-4 text-muted text-[15px] sm:text-[16px] leading-relaxed max-w-[560px] mx-auto text-pretty">
            Describe your business in your own words. You&rsquo;ll review every module and field before anything goes live.
          </p>
          <div className="mt-7 sm:mt-9 text-left"><PromptBuilder aiOn={aiAvailable()} /></div>
        </div>
      </section>

      <div className="page-w pb-20 space-y-12 sm:space-y-16">
        <section>
          <SectionHead title="My CRMs" sub={crms.length ? `${crms.length} CRM${crms.length === 1 ? "" : "s"}, most recent first` : "The CRMs you build or join appear here."}
            action={crms.length > 0 ? <Link href="/app/crms" className="inline-flex items-center gap-0.5 h-8 px-3 rounded-full border border-black/[.09] text-[13px] font-medium text-ink-2 hover:bg-paper transition">See all <ChevronRight className="size-4" /></Link> : null} />
          {crms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/[.14] bg-[#fbfbfa] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5">
              <span className="size-12 shrink-0 rounded-2xl bg-white border border-black/[.07] shadow-[0_1px_2px_rgba(15,23,42,.05)] grid place-items-center text-brand"><LayoutGrid className="size-5" /></span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-[15.5px]">Build your first CRM</div>
                <p className="mt-1 text-[13.5px] text-muted leading-relaxed">Describe your business above and the AI drafts it in a minute, or start from one of the templates below.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="#build" className="h-9 px-4 rounded-full bg-ink text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-ink-2 transition"><Sparkles className="size-4" /> Describe it</Link>
                <Link href="#templates" className="h-9 px-4 rounded-full border border-black/[.12] bg-white text-[13.5px] font-medium inline-flex items-center hover:bg-paper transition">Browse templates</Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {recent.map((c) => <CrmCard key={c.id} crm={c} records={countRecords(c.id)} href={crmHref(c, user)} manage={crmHref(c, user).startsWith("/app/")} canDelete={c.ownerId === user.id} />)}
              {recent.length < 3 && (
                <Link href="#build" className="group rounded-[18px] border border-dashed border-black/[.14] bg-[#fbfbfa] hover:bg-brand-soft/50 hover:border-brand/40 transition grid place-items-center min-h-[200px] text-center p-6">
                  <div>
                    <span className="mx-auto size-10 rounded-full bg-white border border-black/[.08] grid place-items-center text-ink-2 group-hover:text-brand transition"><Plus className="size-5" /></span>
                    <div className="mt-3 font-medium text-[14.5px]">Build another CRM</div>
                    <div className="text-[12.5px] text-muted mt-0.5">Describe it above or pick a template</div>
                  </div>
                </Link>
              )}
            </div>
          )}
        </section>

        <section id="templates" className="scroll-mt-20">
          <SectionHead title="Start from a template" sub="Industry-ready modules, fields and pipelines. Everything stays editable."
            action={<span className="inline-flex items-center h-7 px-2.5 rounded-full bg-mint-soft text-mint text-[12px] font-medium">All fit the Free plan</span>} />
          <TemplateGallery templates={templates} />
        </section>
      </div>
    </div>
  );
}

function SectionHead({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 mb-4 sm:mb-5">
      <div className="min-w-0">
        <h2 className="text-[17px] sm:text-[18px] font-semibold tracking-[-0.01em]">{title}</h2>
        {sub && <p className="text-[13.5px] text-muted mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
