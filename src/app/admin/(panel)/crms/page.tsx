import Link from "next/link";
import { Ban, ExternalLink, Eye, RotateCcw, Trash2 } from "lucide-react";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { IconSubmit } from "@/components/form";
import { AdminHeader, Chip, iconBtn, inDateRange, paginate, Pagination } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";
import { AdminPlanSelect } from "@/components/admin-plan-select";
import { deleteCrmNow, setCrmPlan, suspendCrmNow, unsuspendCrm } from "@/app/admin/actions";

export const metadata = { title: "CRMs" };

type SP = { q?: string; plan?: string; status?: string; domain?: string; from?: string; to?: string; sort?: string; page?: string; size?: string };

export default async function Crms({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/crms");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const db = read();
  const loc = adminLocale();
  const ownerEmail = (id: string) => db.users.find((u) => u.id === id)?.email ?? "deleted account";
  const count = new Map(db.crms.map((c) => [c.id, Object.values(db.records[c.id] ?? {}).reduce((a, r) => a + r.length, 0)]));
  const priceOf = (id: string) => PLANS.find((p) => p.id === id)?.priceUsd ?? 0;

  let crms = db.crms.filter((c) => {
    if (q && !`${c.name} ${c.slug} ${ownerEmail(c.ownerId)} ${c.domains.map((d) => d.host).join(" ")}`.toLowerCase().includes(q)) return false;
    if (sp.plan && c.plan !== sp.plan) return false;
    if (sp.status === "live" && (c.status !== "live" || c.suspended)) return false;
    if (sp.status === "draft" && (c.status !== "draft" || c.suspended)) return false;
    if (sp.status === "suspended" && !c.suspended) return false;
    if (sp.domain === "custom" && !c.domains.some((d) => d.status === "verified")) return false;
    if (sp.domain === "pending" && !c.domains.some((d) => d.status !== "verified")) return false;
    if (sp.domain === "none" && c.domains.length) return false;
    return inDateRange(c.createdAt, sp.from, sp.to, loc.timeZone);
  });
  const sorters: Record<string, (a: (typeof crms)[number], b: (typeof crms)[number]) => number> = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    name: (a, b) => a.name.localeCompare(b.name),
    records: (a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0),
    team: (a, b) => b.members.length - a.members.length,
    revenue: (a, b) => priceOf(b.plan) - priceOf(a.plan),
    updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  };
  crms = [...crms].sort(sorters[sp.sort ?? "newest"] ?? sorters.newest);
  const { rows, page, pages, size, total } = paginate(crms, sp);
  const planList = PLANS.map((p) => ({ id: p.id, name: p.name, priceUsd: p.priceUsd }));

  return (
    <>
      <AdminHeader eyebrow="People" title="CRMs" description={`Every CRM built on BeyonCRM. ${db.crms.length.toLocaleString()} in total. You see usage, never their records.`} />
      <AdminFilters path="/admin/crms" values={sp} search="Search name, link, owner or domain"
        fields={[
          { kind: "select", name: "plan", label: "Plan", options: [{ value: "", label: "Any" }, ...PLANS.map((p) => ({ value: p.id, label: p.name }))] },
          { kind: "select", name: "status", label: "Status", options: [{ value: "", label: "Any" }, { value: "live", label: "Live" }, { value: "draft", label: "Draft" }, { value: "suspended", label: "Suspended" }] },
          { kind: "select", name: "domain", label: "Domain", options: [{ value: "", label: "Any" }, { value: "custom", label: "Custom domain live" }, { value: "pending", label: "Waiting for DNS" }, { value: "none", label: "Free link only" }] },
          { kind: "dates", from: "from", to: "to", label: "Created" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "updated", label: "Recently updated" }, { value: "name", label: "Name A–Z" }, { value: "records", label: "Most records" }, { value: "team", label: "Biggest team" }, { value: "revenue", label: "Highest plan" }]} />

      <div className="rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[14px] min-w-[1040px]">
            <thead className="text-left text-[12.5px] text-[#5b647a] bg-[#f7f8fb] border-b border-[#eef1f6]">
              <tr>
                <th className="px-5 py-3 font-medium w-[24%]">CRM</th>
                <th className="px-5 py-3 font-medium">Owner</th>
                <th className="px-5 py-3 font-medium">Plan</th>
                <th className="px-5 py-3 font-medium">Records</th>
                <th className="px-5 py-3 font-medium">Team</th>
                <th className="px-5 py-3 font-medium">Domain</th>
                <th className="px-5 py-3 font-medium">Created</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f6]">
              {rows.map((c) => {
                const n = count.get(c.id) ?? 0;
                const domain = c.domains.find((d) => d.status === "verified")?.host;
                const owner = db.users.find((u) => u.id === c.ownerId);
                return (
                  <tr key={c.id} className="hover:bg-[#fafbfd]">
                    <td className="px-5 py-3">
                      <Link href={`/admin/crms/${c.id}`} className="flex items-center gap-3 group">
                        <span className="size-9 rounded-lg grid place-items-center text-white text-[13.5px] font-semibold shrink-0" style={{ background: c.color }}>{c.name.slice(0, 1).toUpperCase()}</span>
                        <span className="min-w-0">
                          <span className="block font-medium group-hover:underline truncate">{c.name}</span>
                          <span className="block text-[12.5px] text-[#7a8399] truncate">{c.slug}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-3 max-w-[240px]">
                      {owner ? <Link href={`/admin/users/${owner.id}`} className="text-[#3b455e] hover:underline truncate block">{owner.email}</Link> : <span className="text-[#a3abbd]">Deleted account</span>}
                    </td>
                    <td className="px-5 py-3"><AdminPlanSelect crmName={c.name} plan={c.plan} plans={planList} action={setCrmPlan.bind(null, c.id)} /></td>
                    <td className="px-5 py-3 tabular-nums">{n.toLocaleString()}</td>
                    <td className="px-5 py-3 tabular-nums">{c.members.length + 1}</td>
                    <td className="px-5 py-3 text-[#3b455e] max-w-[200px] truncate">
                      {domain ?? (c.domains.length ? <Chip tone="amber">Waiting for DNS</Chip> : <span className="text-[#a3abbd]">Free link</span>)}
                    </td>
                    <td className="px-5 py-3 text-[#3b455e] whitespace-nowrap tabular-nums">{formatDate(c.createdAt, loc)}</td>
                    <td className="px-5 py-3">
                      {c.suspended ? <Chip tone="red">Suspended</Chip> : c.status === "live" ? <Chip tone="green">Live</Chip> : <Chip tone="amber">Draft</Chip>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-0.5">
                        <Link href={`/admin/crms/${c.id}`} className={iconBtn} aria-label={`View ${c.name}`} title="View details"><Eye className="size-4" /></Link>
                        <a href={`/s/${c.slug}`} target="_blank" rel="noreferrer" className={iconBtn} aria-label={`Open ${c.name}'s sign-in page`} title="Open its sign-in page"><ExternalLink className="size-4" /></a>
                        {c.suspended ? (
                          <form action={unsuspendCrm.bind(null, c.id)}>
                            <IconSubmit label="Restore access" className={iconBtn}
                              confirm={{ title: `Restore ${c.name}?`, body: "Its team can open it again straight away.", confirmLabel: "Restore", tone: "default" }}>
                              <RotateCcw className="size-4" />
                            </IconSubmit>
                          </form>
                        ) : (
                          <form action={suspendCrmNow.bind(null, c.id)}>
                            <IconSubmit label="Suspend (revoke access)" className={iconBtn}
                              confirm={{ title: `Suspend ${c.name}?`, body: "Nobody on its team can open it until you restore it. Its data is kept.", confirmLabel: "Suspend" }}>
                              <Ban className="size-4" />
                            </IconSubmit>
                          </form>
                        )}
                        <form action={deleteCrmNow.bind(null, c.id)}>
                          <IconSubmit label="Delete CRM" className={`${iconBtn} hover:!bg-[#fdecea] hover:!text-[#c2362b]`}
                            confirm={{ title: `Delete ${c.name}?`, body: `This deletes the CRM, its ${n.toLocaleString()} record${n === 1 ? "" : "s"}, notes, files and audit log, and its link stops working for the whole team. It can't be undone.`, confirmLabel: "Delete CRM" }}>
                            <Trash2 className="size-4" />
                          </IconSubmit>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={9} className="px-5 py-12 text-center text-[#5b647a]">No CRMs match these filters. Clear them or try another search.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination path="/admin/crms" params={{ ...sp, page: undefined }} page={page} pages={pages} size={size} total={total} noun="CRMs" />
      </div>
    </>
  );
}
