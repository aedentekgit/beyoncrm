import { aiAvailable } from "@/lib/ai";
import { plan } from "@/lib/plans";
import { totalumEnabled } from "@/lib/totalum";
import { Workspace } from "@/components/build/workspace";

export const dynamic = "force-dynamic";

/** A new CRM: the chat asks a few questions, builds the first draft, then moves to /build/<id>. */
export default async function NewBuild({ searchParams }: { searchParams: Promise<{ q?: string; name?: string }> }) {
  const { q, name } = await searchParams;
  const free = plan("free");
  return (
    <Workspace crm={null} aiOn={aiAvailable()} customOn={totalumEnabled()} prompt={q?.slice(0, 4000)} presetName={name?.slice(0, 60)}
      plan={{ id: free.id, name: free.name, modules: free.limits.modules, canPublish: free.canPublish }} />
  );
}
