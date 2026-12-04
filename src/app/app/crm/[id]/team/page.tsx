import { Send, Trash2 } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { read } from "@/lib/db";
import { plan } from "@/lib/plans";
import { Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { addMember, removeMember, resendInvite } from "../../../actions";

export const metadata = { title: "Team" };

export default async function Team({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm } = await requireCrmOwner(id);
  const owner = read().users.find((u) => u.id === crm.ownerId)!;
  const users = read().users;
  return (
    <div className="max-w-3xl space-y-6">
      <section className="card p-6">
        <h2 className="font-semibold">Invite a teammate</h2>
        <p className="text-sm text-muted mt-1 mb-4">We email them a link. They sign up or sign in with this email, then the CRM opens. {crm.members.length + 1} of {plan(crm.plan).limits.seats} seats used.</p>
        <ActionForm action={addMember} hidden={{ crmId: crm.id }} submit="Add member" inline>
          <input name="email" type="email" required placeholder="teammate@company.com" className="field !w-72" />
          <select name="role" className="field !w-36" defaultValue="editor">
            <option value="admin">Admin</option><option value="editor">Editor</option><option value="viewer">Viewer</option>
          </select>
        </ActionForm>
      </section>
      <section className="card">
        <ul className="divide-y divide-line">
          <li className="px-6 py-4 flex items-center gap-3"><span className="font-medium">{owner.email}</span><Badge tone="dark">Owner</Badge></li>
          {crm.members.map((m) => {
            const u = users.find((x) => x.email === m.email);
            return (
              <li key={m.email} className="px-6 py-4 flex flex-wrap items-center gap-3">
                <span className="font-medium">{m.email}</span>
                <Badge tone={m.role === "admin" ? "brand" : "neutral"}>{m.role}</Badge>
                {!u ? <Badge tone="amber">Not signed up yet</Badge> : u.mfaEnabled ? <Badge tone="mint">MFA on</Badge> : crm.security.requireMfa ? <Badge tone="coral">Needs MFA</Badge> : null}
                <div className="ml-auto flex gap-1">
                  {!u && <form action={resendInvite.bind(null, crm.id, m.email)}><Submit variant="ghost"><Send className="size-3.5" /> Resend invite</Submit></form>}
                  <form action={removeMember.bind(null, crm.id, m.email)}><Submit variant="ghost" confirm={{ title: `Remove ${m.email}?`, body: `They lose access to ${crm.name} straight away. Records they created stay. You can invite them again later.`, confirmLabel: "Remove member" }}><Trash2 className="size-3.5" /> Remove</Submit></form>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="card p-6 text-sm text-ink-2">
        <div className="font-semibold mb-2">Roles</div>
        <p><b>Admin</b> can change the builder, domains, security and team. <b>Editor</b> can create, edit and delete records. <b>Viewer</b> can only read.</p>
      </section>
    </div>
  );
}
