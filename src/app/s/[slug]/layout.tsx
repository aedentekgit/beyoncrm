import type { Metadata } from "next";
import { logoUrl } from "@/components/crm-mark";
import { showsBranding } from "@/components/runtime-shell";
import { resolveCrm } from "@/lib/runtime";

/** Hosted CRMs are titled with the CRM's own name (and logo as the tab icon), not BeyonCRM's. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { crm, base } = await resolveCrm(slug);
  if (!crm) return { title: "CRM not found", robots: { index: false } };
  const icon = logoUrl(crm, base);
  return {
    // "absolute" so the platform's "· BeyonCRM" title template doesn't apply to white-labelled CRMs.
    title: { absolute: crm.name, template: `%s · ${crm.name}` },
    description: showsBranding(crm) ? `${crm.name}, built with BeyonCRM` : crm.name,
    robots: { index: false, follow: false },
    ...(icon ? { icons: { icon } } : {}),
  };
}

export default function HostedLayout({ children }: { children: React.ReactNode }) {
  return children;
}
