import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Ban, RotateCcw } from "lucide-react";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { PLATFORM_DOMAIN } from "@/lib/crm";
import { read } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { plan, PLANS } from "@/lib/plans";
import { Badge, Notice } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { AdminHeader, Stat } from "@/components/admin-ui";
import { setCrmPlan, suspendCrm, unsuspendCrm } from "@/app/admin/actions";

export const metadata = { title: "CRM" };

/** Metadata only: admins see the shape and usage of a CRM, never its records. */
export default async function CrmDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/crms/${id}`);
  const db = read();
  const c = db.crms.find((x) => x.id === id);
  if (!c) notFound();
  const loc = adminLocale();
  const owner = db.users.find((u) => u.id === c.ownerId);
  const p = plan(c.plan);
  const records = Object.values(db.records[c.id] ?? {}).reduce((a, r) => a + r.length, 0);
  const storage = db.files.filter((f) => f.crmId === c.id).reduce((a, f) => a + f.size, 0);
  const events = db.audit.filter((e) => e.crmId === c.id && !e.action.startsWith("record.")).slice(-12).reverse();

  return (
    <>
      <Link href="/admin/crms" className="text-sm text-muted inline-flex items-center gap-1.5 hover:text-ink mb-3"><ArrowLeft className="size-4" /> CRMs</Link>
      <AdminHeader eyebrow="CRM" title={c.name} description={<><span className="font-mono">{c.slug}.{PLATFORM_DOMAIN}</span> · created {formatDate(c.createdAt, loc)}</>}
        actions={<div className="flex gap-1.5">{c.suspended ? <Badge tone="coral">Suspended</Badge> : c.status === "live" ? <Badge tone="mint">Live</Badge> : <Badge tone="amber">Draft</Badge>}<Badge tone="brand">{p.name}</Badge></div>} />

      {c.suspended && <div className="mb-6"><Notice tone="coral">Suspended {formatDateTime(c.suspended.at, loc)} by {c.suspended.by}{c.suspended.reason ? `: “${c.suspended.reason}”` : ""}. Its team sees “This CRM is unavailable”.</Notice></div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Records" value={records.toLocaleString()} hint={`of ${p.limits.records.toLocaleString()} on ${p.name}`} />
        <Stat label="Team" value={c.members.length + 1} hint={`of ${p.limits.seats} seats`} />
        <Stat label="Modules" value={(c.published ?? c.schema).modules.length} hint={`v${c.versions.at(-1)?.version ?? 0} published`} />
        <Stat label="Files" value={`${(storage / 1048576).toFixed(1)} MB`} hint={`of ${p.limits.storageMb.toLocaleString()} MB`} />
      </div>

      <div className="mt-6 grid lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="font-semibold mb-3">People</div>
            <ul className="divide-y divide-line text-sm">
              <li className="py-2 flex items-center gap-3">
                {owner ? <Link href={`/admin/users/${owner.id}`} className="flex-1 hover:underline">{owner.email}</Link> : <span className="flex-1 text-muted">Deleted account</span>}
                <Badge tone="dark">Owner</Badge>
              </li>
              {c.members.map((m) => {
                const u = db.users.find((x) => x.email.toLowerCase() === m.email.toLowerCase());
                return (
                  <li key={m.email} className="py-2 flex items-center gap-3">
                    {u ? <Link href={`/admin/users/${u.id}`} className="flex-1 hover:underline">{m.email}</Link> : <span className="flex-1">{m.email} <span className="text-muted">(not signed up)</span></span>}
                    <Badge>{m.role}</Badge>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="card p-6">
            <div className="font-semibold mb-3">Domains</div>
            {c.domains.length === 0 ? <p className="text-sm text-muted">Only the free link.</p> : (
              <ul className="text-sm space-y-1.5">{c.domains.map((d) => <li key={d.host} className="flex gap-2"><span className="font-mono flex-1">{d.host}</span>{d.status === "verified" ? <Badge tone="mint">Live</Badge> : <Badge tone="amber">Pending</Badge>}</li>)}</ul>
            )}
          </section>
          <section className="card p-6">
            <div className="font-semibold mb-3">Recent changes</div>
            <ul className="space-y-1.5 text-[13px]">
              {events.map((e) => <li key={e.id} className="flex gap-3"><span className="font-mono text-ink-2 flex-1 truncate">{e.action}</span><span className="text-muted truncate max-w-[200px]">{e.actor}</span><span className="text-faint shrink-0">{formatDate(e.at, loc)}</span></li>)}
              {events.length === 0 && <li className="text-muted">Nothing yet.</li>}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <div className="font-semibold mb-1">Plan</div>
            <p className="text-[12.5px] text-muted mb-3">Set by hand, e.g. for a trial or a deal agreed outside Stripe. It doesn&rsquo;t change any Stripe subscription.</p>
            <ActionForm action={setCrmPlan.bind(null, c.id)} submit="Set plan" inline>
              <select name="plan" defaultValue={c.plan} aria-label="Plan" className="field !w-44">
                {PLANS.map((x) => <option key={x.id} value={x.id}>{x.name} (${x.priceUsd}/mo)</option>)}
              </select>
            </ActionForm>
          </section>
          <section className="card p-5">
            <div className="font-semibold mb-3">Access</div>
            {c.suspended ? (
              <form action={unsuspendCrm.bind(null, c.id)}>
                <Submit variant="primary" confirm={{ title: `Restore ${c.name}?`, body: "Its team can open it again straight away.", confirmLabel: "Restore", tone: "default" }}><RotateCcw className="size-3.5" /> Lift suspension</Submit>
              </form>
            ) : (
              <ActionForm action={suspendCrm.bind(null, c.id)} submit="Suspend CRM" variant="danger"
                confirm={{ title: `Suspend ${c.name}?`, body: "Nobody on its team can open it until you lift it. Its data is kept. The owner still sees it in their dashboard with a notice.", confirmLabel: "Suspend" }}>
                <div>
                  <label className="label flex items-center gap-1.5" htmlFor="crm-reason"><Ban className="size-3.5" /> Reason (only admins see this)</label>
                  <input id="crm-reason" name="reason" maxLength={200} placeholder="e.g. Payment dispute" className="field" />
                </div>
              </ActionForm>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
