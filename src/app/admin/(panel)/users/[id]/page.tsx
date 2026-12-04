import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Ban, Fingerprint, LogOut, RotateCcw } from "lucide-react";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { Badge, Notice } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { AdminHeader } from "@/components/admin-ui";
import { resetUserMfa, signOutUser, suspendUser, unsuspendUser } from "@/app/admin/actions";

export const metadata = { title: "User" };

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/users/${id}`);
  const db = read();
  const u = db.users.find((x) => x.id === id);
  if (!u) notFound();
  const loc = adminLocale();
  const email = u.email.toLowerCase();
  const owned = db.crms.filter((c) => c.ownerId === u.id);
  const member = db.crms.flatMap((c) => c.members.filter((m) => m.email.toLowerCase() === email).map((m) => ({ c, role: m.role })));
  const sessions = db.sessions.filter((s) => s.userId === u.id && new Date(s.expiresAt) > new Date());
  const events = db.audit.filter((e) => e.actor === u.email).slice(-15).reverse();

  return (
    <>
      <Link href="/admin/users" className="text-sm text-muted inline-flex items-center gap-1.5 hover:text-ink mb-3"><ArrowLeft className="size-4" /> Users</Link>
      <AdminHeader eyebrow="Account" title={u.name} description={<>{u.email} · signed up {formatDate(u.createdAt, loc)}</>}
        actions={<div className="flex gap-1.5">{u.suspended ? <Badge tone="coral">Suspended</Badge> : <Badge tone="mint">Active</Badge>}</div>} />

      {u.suspended && (
        <div className="mb-6">
          <Notice tone="coral">
            Suspended {formatDateTime(u.suspended.at, loc)} by {u.suspended.by}{u.suspended.reason ? `: “${u.suspended.reason}”` : ""}. They can&rsquo;t sign in.
          </Notice>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="font-semibold mb-3">CRMs</div>
            {owned.length + member.length === 0 ? <p className="text-sm text-muted">Not part of any CRM.</p> : (
              <ul className="divide-y divide-line text-sm">
                {owned.map((c) => (
                  <li key={c.id} className="py-2 flex items-center gap-3">
                    <span className="size-3 rounded-[3px]" style={{ background: c.color }} />
                    <Link href={`/admin/crms/${c.id}`} className="flex-1 hover:underline">{c.name}</Link>
                    <Badge tone="dark">Owner</Badge><Badge tone={c.plan === "free" ? "neutral" : "brand"}>{c.plan}</Badge>
                  </li>
                ))}
                {member.map(({ c, role }) => (
                  <li key={c.id} className="py-2 flex items-center gap-3">
                    <span className="size-3 rounded-[3px]" style={{ background: c.color }} />
                    <Link href={`/admin/crms/${c.id}`} className="flex-1 hover:underline">{c.name}</Link>
                    <Badge>{role}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-6">
            <div className="font-semibold mb-3">Recent activity</div>
            {events.length === 0 ? <p className="text-sm text-muted">Nothing recorded.</p> : (
              <ul className="space-y-1.5 text-[13px]">
                {events.map((e) => (
                  <li key={e.id} className="flex gap-3"><span className="font-mono text-ink-2 flex-1 truncate">{e.action}{e.target ? ` · ${e.target}` : ""}</span><span className="text-faint shrink-0">{formatDateTime(e.at, loc)}</span></li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5 text-sm space-y-2">
            <div className="flex justify-between"><span className="text-muted">Two-factor</span>{u.mfaEnabled ? <Badge tone="mint">On</Badge> : <Badge>Off</Badge>}</div>
            <div className="flex justify-between"><span className="text-muted">Email</span>{u.emailVerified === false ? <Badge tone="amber">Not confirmed</Badge> : <Badge tone="mint">Confirmed</Badge>}</div>
            <div className="flex justify-between"><span className="text-muted">Active sessions</span><span className="tabular-nums">{sessions.length}</span></div>
          </section>

            <section className="card p-5 space-y-4">
              <div className="font-semibold">Actions</div>
              {sessions.length > 0 && (
                <form action={signOutUser.bind(null, u.id)}>
                  <Submit confirm={{ title: `Sign ${u.name} out everywhere?`, body: "Every device they're signed in on will need to sign in again.", confirmLabel: "Sign out" }}><LogOut className="size-3.5" /> Sign out everywhere</Submit>
                </form>
              )}
              {u.mfaEnabled && (
                <form action={resetUserMfa.bind(null, u.id)}>
                  <Submit confirm={{ title: "Turn off their two-factor?", body: "Only do this after confirming who's asking, e.g. by a call. They can then sign in with just their password and set two-factor up again. They get an email about it.", confirmLabel: "Turn it off" }}><Fingerprint className="size-3.5" /> Reset two-factor</Submit>
                </form>
              )}
              {u.suspended ? (
                <form action={unsuspendUser.bind(null, u.id)}>
                  <Submit variant="primary" confirm={{ title: `Restore ${u.name}?`, body: "They can sign in again straight away.", confirmLabel: "Restore", tone: "default" }}><RotateCcw className="size-3.5" /> Lift suspension</Submit>
                </form>
              ) : (
                <ActionForm action={suspendUser.bind(null, u.id)} submit="Suspend account" variant="danger"
                  confirm={{ title: `Suspend ${u.name}?`, body: "They're signed out everywhere and can't sign in until you lift it. Their CRMs keep working for their team.", confirmLabel: "Suspend" }}>
                  <div>
                    <label className="label flex items-center gap-1.5" htmlFor="reason"><Ban className="size-3.5" /> Reason (only admins see this)</label>
                    <input id="reason" name="reason" maxLength={200} placeholder="e.g. Spam sign-ups" className="field" />
                  </div>
                </ActionForm>
              )}
            </section>
        </aside>
      </div>
    </>
  );
}
