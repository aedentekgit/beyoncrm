import { ImageIcon, Lock, Palette, Trash2 } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { plan } from "@/lib/plans";
import { Badge, Notice } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { CrmMark, logoUrl } from "@/components/crm-mark";
import { showsBranding } from "@/components/runtime-shell";
import { removeLogo, saveBranding, uploadLogo } from "../../../actions";

export const metadata = { title: "Branding" };

export default async function Branding({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm } = await requireCrmOwner(id);
  const free = crm.plan === "free";
  const logo = logoUrl(crm);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[1fr_340px] gap-6 items-start max-w-5xl">
      <div className="space-y-6">
        <section className="card p-6">
          <div className="flex items-center gap-2 font-semibold"><ImageIcon className="size-4 text-brand" /> Logo</div>
          <p className="text-sm text-muted mt-1 mb-5">Shown on your team&rsquo;s sign-in page and in the CRM&rsquo;s sidebar. PNG, JPG or WebP, up to 1 MB. A square image works best.</p>
          <div className="flex flex-wrap items-center gap-5">
            <CrmMark name={crm.name} color={crm.color} src={logo} className="size-16 rounded-2xl text-[24px] border border-line" />
            <ActionForm action={uploadLogo} hidden={{ crmId: crm.id }} submit={logo ? "Replace logo" : "Upload logo"} variant="secondary" inline>
              <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" required
                className="block text-sm text-ink-2 file:mr-3 file:h-10 file:px-4 file:rounded-[10px] file:border file:border-line-strong file:bg-white file:text-sm file:font-medium hover:file:bg-paper file:cursor-pointer" />
            </ActionForm>
            {logo && <form action={removeLogo.bind(null, crm.id)}><Submit variant="ghost" confirm={{ title: "Remove the logo?", body: "The CRM's initial on its brand colour is shown instead. You can upload a logo again any time.", confirmLabel: "Remove logo" }}><Trash2 className="size-3.5" /> Remove</Submit></form>}
          </div>
        </section>

        <section className="card p-6">
          <div className="flex items-center gap-2 font-semibold"><Palette className="size-4 text-brand" /> Colour and white-label</div>
          <ActionForm action={saveBranding} hidden={{ crmId: crm.id }} submit="Save branding" className="mt-4">
            <div className="flex items-center gap-3">
              <input type="color" name="color" defaultValue={crm.color} aria-label="Brand colour" className="h-10 w-14 rounded-lg border border-line-strong cursor-pointer bg-white p-1" />
              <span className="text-sm text-muted">Brand colour for buttons, highlights and the kanban.</span>
            </div>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" name="showBranding" defaultChecked={showsBranding(crm)} disabled={free} className="size-5 mt-0.5 accent-[#3355ff]" />
              <span>
                <span className="font-medium flex items-center gap-2">Show &ldquo;Built with BeyonCRM&rdquo; {free && <Badge tone="neutral"><Lock className="size-3" /> Starter</Badge>}</span>
                <span className="block text-sm text-muted">Turn it off to make the CRM fully yours: your logo, colour and domain, with no mention of BeyonCRM.</span>
              </span>
            </label>
            {/* A disabled checkbox isn't submitted, so keep Free CRMs' branding on explicitly. */}
            {free && <input type="hidden" name="showBranding" value="on" />}
          </ActionForm>
          {free && <div className="mt-4"><Notice tone="amber">White-label starts on Starter ({`$${plan("starter").priceUsd}`}/mo).</Notice></div>}
        </section>
      </div>

      <div className="card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-line text-[12px] text-muted">Preview: sign-in page</div>
        <div className="p-6 bg-paper">
          <div className="flex items-center gap-2.5 mb-5">
            <CrmMark name={crm.name} color={crm.color} src={logo} className="size-9 rounded-xl" />
            <span className="font-semibold text-lg tracking-tight truncate">{crm.name}</span>
          </div>
          <div className="text-[20px] font-semibold">Sign in</div>
          <div className="mt-3 space-y-2">
            <div className="h-9 rounded-lg bg-white border border-line" />
            <div className="h-9 rounded-lg bg-white border border-line" />
            <div className="h-10 rounded-lg" style={{ background: crm.color }} />
          </div>
          {showsBranding(crm) && <div className="mt-4 text-[11px] text-faint">Built with BeyonCRM</div>}
        </div>
      </div>
    </div>
  );
}
