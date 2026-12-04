import { Boxes, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { countRecords, crmHref, crmsFor } from "@/lib/crm";
import { Empty, LinkButton, PageHeader } from "@/components/ui";
import { CrmCard } from "@/components/crm-card";

export const metadata = { title: "All CRMs" };

export default async function AllCrms({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser("/app/crms");
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const all = [...crmsFor(user)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const crms = q ? all.filter((c) => `${c.name} ${c.slug} ${c.description}`.toLowerCase().includes(q)) : all;
  return (
    <div className="page-w py-10">
      <PageHeader title="All CRMs"
        description={q ? `${crms.length} of ${all.length} match “${q}”` : "Every CRM here is its own hosted app with its own link, plan and security settings."}
        actions={<LinkButton href="/build"><Plus className="size-4" /> New CRM</LinkButton>} />
      {crms.length === 0 ? (
        q
          ? <Empty icon={<Boxes className="size-5" />} title="No matches" body="Try another name, or clear the search." action={<LinkButton href="/app/crms" variant="secondary">Clear search</LinkButton>} />
          : <Empty icon={<Boxes className="size-5" />} title="Build your first CRM" body="Describe your business or start from a template. You can change everything later." action={<LinkButton href="/build">Start building</LinkButton>} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {crms.map((c) => <CrmCard key={c.id} crm={c} records={countRecords(c.id)} href={crmHref(c, user)} manage={crmHref(c, user).startsWith("/app/")} canDelete={c.ownerId === user.id} />)}
        </div>
      )}
    </div>
  );
}
