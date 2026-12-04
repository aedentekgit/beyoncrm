import { adminLocale, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { AdminHeader, inDateRange, paginate, Pagination } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";

export const metadata = { title: "Activity" };

type SP = { q?: string; kind?: string; crm?: string; who?: string; from?: string; to?: string; sort?: string; page?: string; size?: string };

const KINDS = [
  { value: "", label: "Any" },
  { value: "admin.", label: "Admin actions" },
  { value: "login.", label: "Sign-ins" },
  { value: "failed", label: "Failed sign-ins" },
  { value: "account.", label: "Accounts" },
  { value: "password.", label: "Passwords" },
  { value: "record.", label: "Records" },
  { value: "plan.", label: "Plan changes" },
  { value: "crm.", label: "CRM changes" },
  { value: "data.", label: "Exports" },
];

export default async function Activity({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/activity");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const db = read();
  const loc = adminLocale();
  const crmName = new Map(db.crms.map((c) => [c.id, c.name]));

  let events = db.audit.filter((e) => {
    if (sp.kind === "failed" ? !/login\.failed|login_failed/.test(e.action) : sp.kind && !e.action.startsWith(sp.kind)) return false;
    if (sp.crm === "none" ? !!e.crmId : sp.crm && e.crmId !== sp.crm) return false;
    if (sp.who === "admin" && !e.action.startsWith("admin.")) return false;
    if (sp.who === "system" && !["system", "stripe"].includes(e.actor)) return false;
    if (sp.who === "people" && (e.action.startsWith("admin.") || ["system", "stripe"].includes(e.actor))) return false;
    if (q && !`${e.actor} ${e.action} ${e.target ?? ""} ${e.ip ?? ""}`.toLowerCase().includes(q)) return false;
    return inDateRange(e.at, sp.from, sp.to, loc.timeZone);
  });
  events = sp.sort === "oldest" ? events : [...events].reverse();
  const { rows, page, pages, size, total } = paginate(events, sp);

  return (
    <>
      <AdminHeader eyebrow="Platform" title="Activity" description="The platform-wide audit log. Admin actions are in red, failed sign-ins in amber." />
      <AdminFilters path="/admin/activity" values={sp} search="Search email, action, target or IP"
        fields={[
          { kind: "select", name: "kind", label: "Type", options: KINDS },
          { kind: "select", name: "who", label: "Done by", options: [{ value: "", label: "Anyone" }, { value: "people", label: "Customers" }, { value: "admin", label: "Admin" }, { value: "system", label: "System and Stripe" }] },
          { kind: "select", name: "crm", label: "CRM", options: [{ value: "", label: "Any" }, { value: "none", label: "Not tied to a CRM" }, ...db.crms.map((c) => ({ value: c.id, label: c.name }))] },
          { kind: "dates", from: "from", to: "to", label: "When" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }]} />

      <div className="rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] min-w-[960px]">
            <thead className="text-left text-[12.5px] text-[#5b647a] bg-[#f7f8fb] border-b border-[#eef1f6]">
              <tr>{["When", "Who", "Action", "Target", "CRM", "IP address"].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f6]">
              {rows.map((e) => {
                const tone = e.action.startsWith("admin.") && !e.action.endsWith("login_failed") ? "text-[#b3261e]" : /login_failed|login\.failed/.test(e.action) ? "text-[#8a5a00]" : "text-[#1f2a44]";
                return (
                  <tr key={e.id} className="hover:bg-[#fafbfd]">
                    <td className="px-5 py-2.5 whitespace-nowrap text-[#5b647a] tabular-nums">{formatDateTime(e.at, loc)}</td>
                    <td className="px-5 py-2.5 truncate max-w-[240px]">{e.actor}</td>
                    <td className={`px-5 py-2.5 font-medium ${tone}`}>{e.action}</td>
                    <td className="px-5 py-2.5 text-[#3b455e] truncate max-w-[260px]">{e.target}</td>
                    <td className="px-5 py-2.5 text-[#3b455e] truncate max-w-[180px]">{e.crmId ? crmName.get(e.crmId) ?? "Deleted CRM" : ""}</td>
                    <td className="px-5 py-2.5 text-[#7a8399] tabular-nums">{e.ip}</td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center text-[#5b647a]">No events match these filters. Clear them or try another search.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination path="/admin/activity" params={{ ...sp, page: undefined }} page={page} pages={pages} size={size} total={total} noun="events" />
      </div>
    </>
  );
}
