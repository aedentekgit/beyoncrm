import Link from "next/link";
import { Ban, Eye, Fingerprint, LogOut, RotateCcw, Trash2 } from "lucide-react";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { IconSubmit } from "@/components/form";
import { AdminHeader, Chip, iconBtn, inDateRange, paginate, Pagination } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";
import { ago } from "@/components/crm-card";
import { deleteUserAccount, resetUserMfa, signOutUser, suspendUserNow, unsuspendUser } from "@/app/admin/actions";

export const metadata = { title: "Users" };

type SP = { q?: string; status?: string; security?: string; email?: string; crms?: string; from?: string; to?: string; sort?: string; page?: string; size?: string };


export default async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/users");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const db = read();
  const loc = adminLocale();
  const lastSeen = new Map<string, string>();
  const sessionCount = new Map<string, number>();
  for (const s of db.sessions) {
    if ((lastSeen.get(s.userId) ?? "") < s.lastSeenAt) lastSeen.set(s.userId, s.lastSeenAt);
    if (new Date(s.expiresAt) > new Date()) sessionCount.set(s.userId, (sessionCount.get(s.userId) ?? 0) + 1);
  }
  const ownedCount = new Map<string, number>();
  for (const c of db.crms) ownedCount.set(c.ownerId, (ownedCount.get(c.ownerId) ?? 0) + 1);

  let users = db.users.filter((u) => {
    if (q && !`${u.name} ${u.email}`.toLowerCase().includes(q)) return false;
    if (sp.status === "active" && u.suspended) return false;
    if (sp.status === "suspended" && !u.suspended) return false;
    if (sp.security === "on" && !u.mfaEnabled) return false;
    if (sp.security === "off" && u.mfaEnabled) return false;
    if (sp.email === "confirmed" && u.emailVerified === false) return false;
    if (sp.email === "unconfirmed" && u.emailVerified !== false) return false;
    if (sp.crms === "owner" && !ownedCount.get(u.id)) return false;
    if (sp.crms === "none" && ownedCount.get(u.id)) return false;
    return inDateRange(u.createdAt, sp.from, sp.to, loc.timeZone);
  });
  const sorters: Record<string, (a: (typeof users)[number], b: (typeof users)[number]) => number> = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    name: (a, b) => a.name.localeCompare(b.name),
    active: (a, b) => (lastSeen.get(b.id) ?? "").localeCompare(lastSeen.get(a.id) ?? ""),
    crms: (a, b) => (ownedCount.get(b.id) ?? 0) - (ownedCount.get(a.id) ?? 0),
  };
  users = [...users].sort(sorters[sp.sort ?? "newest"] ?? sorters.newest);
  const { rows, page, pages, size, total } = paginate(users, sp);

  return (
    <>
      <AdminHeader eyebrow="People" title="Users" description={`Every account on BeyonCRM. ${db.users.length.toLocaleString()} in total.`} />
      <AdminFilters path="/admin/users" values={sp} search="Search name or email"
        fields={[
          { kind: "select", name: "status", label: "Status", options: [{ value: "", label: "Any" }, { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }] },
          { kind: "select", name: "security", label: "Two-factor", options: [{ value: "", label: "Any" }, { value: "on", label: "On" }, { value: "off", label: "Off" }] },
          { kind: "select", name: "email", label: "Email", options: [{ value: "", label: "Any" }, { value: "confirmed", label: "Confirmed" }, { value: "unconfirmed", label: "Not confirmed" }] },
          { kind: "select", name: "crms", label: "CRMs", options: [{ value: "", label: "Any" }, { value: "owner", label: "Owns a CRM" }, { value: "none", label: "Owns none" }] },
          { kind: "dates", from: "from", to: "to", label: "Signed up" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "name", label: "Name A–Z" }, { value: "active", label: "Recently active" }, { value: "crms", label: "Most CRMs" }]} />

      <div className="rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[14px] min-w-[980px]">
            <thead className="text-left text-[12.5px] text-[#5b647a] bg-[#f7f8fb] border-b border-[#eef1f6]">
              <tr>
                <th className="px-5 py-3 font-medium w-[30%]">Person</th>
                <th className="px-5 py-3 font-medium">Signed up</th>
                <th className="px-5 py-3 font-medium">Last active</th>
                <th className="px-5 py-3 font-medium">CRMs</th>
                <th className="px-5 py-3 font-medium">Sessions</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f6]">
              {rows.map((u) => {
                const owned = db.crms.filter((c) => c.ownerId === u.id);
                const seen = lastSeen.get(u.id);
                const sessions = sessionCount.get(u.id) ?? 0;
                return (
                  <tr key={u.id} className="hover:bg-[#fafbfd]">
                    <td className="px-5 py-3">
                      <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 group">
                        <span className="size-9 rounded-full bg-[#e8ecff] text-[#2a3fb8] grid place-items-center text-[13.5px] font-semibold shrink-0">{u.name.slice(0, 1).toUpperCase()}</span>
                        <span className="min-w-0">
                          <span className="block font-medium group-hover:underline truncate">{u.name}</span>
                          <span className="block text-[12.5px] text-[#7a8399] truncate">{u.email}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-[#3b455e] whitespace-nowrap tabular-nums">{formatDate(u.createdAt, loc)}</td>
                    <td className="px-5 py-3 text-[#3b455e] whitespace-nowrap">{seen ? ago(seen) : <span className="text-[#a3abbd]">Never</span>}</td>
                    <td className="px-5 py-3 tabular-nums">{owned.length}</td>
                    <td className="px-5 py-3 tabular-nums">{sessions}</td>
                    <td className="px-5 py-3">
                      <span className="flex flex-wrap gap-1">
                        {u.suspended ? <Chip tone="red">Suspended</Chip> : <Chip tone="green">Active</Chip>}
                        {u.mfaEnabled && <Chip tone="blue">2FA</Chip>}
                        {u.emailVerified === false && <Chip tone="amber">Unconfirmed</Chip>}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-0.5">
                        <Link href={`/admin/users/${u.id}`} className={iconBtn} aria-label={`View ${u.name}`} title="View details"><Eye className="size-4" /></Link>
                        {u.suspended ? (
                          <form action={unsuspendUser.bind(null, u.id)}>
                            <IconSubmit label="Restore access" className={iconBtn}
                              confirm={{ title: `Restore ${u.name}?`, body: "They can sign in again straight away.", confirmLabel: "Restore", tone: "default" }}>
                              <RotateCcw className="size-4" />
                            </IconSubmit>
                          </form>
                        ) : (
                          <form action={suspendUserNow.bind(null, u.id)}>
                            <IconSubmit label="Suspend (revoke access)" className={iconBtn}
                              confirm={{ title: `Suspend ${u.name}?`, body: "They're signed out everywhere and can't sign in until you restore them. Their CRMs keep working for their team.", confirmLabel: "Suspend" }}>
                              <Ban className="size-4" />
                            </IconSubmit>
                          </form>
                        )}
                        <form action={signOutUser.bind(null, u.id)}>
                          <IconSubmit label={sessions ? `Sign out everywhere (${sessions} session${sessions === 1 ? "" : "s"})` : "Sign out everywhere"} className={iconBtn}
                            confirm={{ title: `Sign ${u.name} out everywhere?`, body: sessions ? `Ends ${sessions} active session${sessions === 1 ? "" : "s"}. They can sign in again with their password.` : "They have no active sessions right now.", confirmLabel: "Sign out" }}>
                            <LogOut className="size-4" />
                          </IconSubmit>
                        </form>
                        {u.mfaEnabled ? (
                          <form action={resetUserMfa.bind(null, u.id)}>
                            <IconSubmit label="Reset two-factor" className={iconBtn}
                              confirm={{ title: `Turn off ${u.name}'s two-factor?`, body: "Only after confirming who's asking, e.g. by a call. They sign in with just their password and set it up again. They get an email about it.", confirmLabel: "Turn it off" }}>
                              <Fingerprint className="size-4" />
                            </IconSubmit>
                          </form>
                        ) : (
                          <button type="button" disabled className={iconBtn} title="Two-factor is already off" aria-label="Two-factor is already off"><Fingerprint className="size-4" /></button>
                        )}
                        <form action={deleteUserAccount.bind(null, u.id)}>
                          <IconSubmit label="Delete account" className={`${iconBtn} hover:!bg-[#fdecea] hover:!text-[#c2362b]`}
                            confirm={{
                              title: `Delete ${u.email}?`,
                              body: owned.length
                                ? `This deletes their account and the ${owned.length} CRM${owned.length === 1 ? "" : "s"} they own (${owned.map((c) => c.name).join(", ")}), with every record, file and team. It can't be undone.`
                                : "This deletes their account and removes them from every team. It can't be undone.",
                              confirmLabel: "Delete account",
                            }}>
                            <Trash2 className="size-4" />
                          </IconSubmit>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={7} className="px-5 py-12 text-center text-[#5b647a]">No accounts match these filters. Clear them or try another search.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination path="/admin/users" params={{ ...sp, page: undefined }} page={page} pages={pages} size={size} total={total} noun="accounts" />
      </div>
    </>
  );
}

