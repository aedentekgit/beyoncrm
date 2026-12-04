import { requireCrmOwner } from "@/lib/auth";
import { aiAvailable } from "@/lib/ai";
import { PLATFORM_DOMAIN } from "@/lib/crm";
import { FREE_CUSTOM_CHANGES, plan } from "@/lib/plans";
import { codeStudioOn, totalumEnabled } from "@/lib/totalum";
import { Workspace } from "@/components/build/workspace";
import { CustomWorkspace } from "@/components/build/custom-workspace";
import type { Crm, StudioApp } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Code Studio apps, including the single extension older versions kept in crm.totalum. */
function studioApps(crm: Crm): StudioApp[] {
  const apps = crm.studio ?? [];
  const old = crm.totalum;
  if (!old || apps.some((a) => a.projectId === old.projectId)) return apps;
  return [{
    projectId: old.projectId, label: "Extension", createdAt: old.startedAt, createdBy: "", updatedAt: old.startedAt,
    agent: "ready", previewUrl: old.previewUrl, chat: [],
  }, ...apps];
}

export default async function BuildCrm({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pane?: string }> }) {
  const { id } = await params;
  const { pane } = await searchParams;
  const { crm } = await requireCrmOwner(id);
  const p = plan(crm.plan);
  if (crm.kind === "custom" && crm.app) {
    return (
      <CustomWorkspace key={crm.id} crm={{ id: crm.id, name: crm.name, status: crm.status, app: crm.app }}
        plan={{ id: p.id, name: p.name, canPublish: p.canPublish, freeChanges: FREE_CUSTOM_CHANGES }} />
    );
  }
  // Hidden unless switched on, except for a CRM that already has apps (they stay reachable).
  const apps = studioApps(crm);
  const showStudio = codeStudioOn() || (apps.length > 0 && totalumEnabled());
  const host = crm.domains.find((d) => d.status === "verified")?.host ?? `${crm.slug}.${PLATFORM_DOMAIN}`;
  return (
    <Workspace key={crm.id} aiOn={aiAvailable()} initialPane={pane === "studio" && showStudio ? "studio" : undefined}
      crm={{ id: crm.id, name: crm.name, color: crm.color, slug: crm.slug, host, status: crm.status, schema: crm.schema, chat: crm.chat ?? [] }}
      plan={{ id: p.id, name: p.name, modules: p.limits.modules, canPublish: p.canPublish }}
      studio={showStudio ? { allowed: p.codeStudio, configured: totalumEnabled(), limit: p.studioApps, planName: p.name, apps } : undefined} />
  );
}
