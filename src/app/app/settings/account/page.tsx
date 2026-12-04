import Link from "next/link";
import { Download, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { crmsFor } from "@/lib/crm";
import { buttonClass, Notice } from "@/components/ui";
import { ActionForm } from "@/components/form";
import { Section } from "@/components/settings-section";
import { deleteAccount } from "../actions";

export const metadata = { title: "Data & account" };

export default async function DataAndAccount() {
  const user = await requireUser("/app/settings/account");
  const owned = crmsFor(user).filter((c) => c.ownerId === user.id);
  return (
    <>
      <Section title="Download your data" icon={<Download />}
        description="A JSON file with your profile, sessions, memberships, the notes and tasks you wrote, and your activity log. Records inside a CRM are exported by its owner from the CRM's Security tab.">
        <a href="/api/account/export" className={buttonClass("secondary")}><Download className="size-4" /> Download my data</a>
      </Section>

      <section className="card p-6 border-coral/30">
        <div className="flex items-center gap-2.5">
          <TriangleAlert className="size-[18px] text-coral" />
          <h2 className="font-semibold">Delete account</h2>
        </div>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Permanently deletes your login and removes you from every team. Records you added to other people&rsquo;s CRMs stay with those CRMs. This can&rsquo;t be undone.
        </p>
        {owned.length > 0 ? (
          <div className="mt-5">
            <Notice tone="amber">
              You own {owned.length} CRM{owned.length === 1 ? "" : "s"}. Transfer each to a teammate or delete it first:{" "}
              {owned.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link href={`/app/crm/${c.id}/general`} className="underline font-medium">{c.name}</Link></span>)}
            </Notice>
          </div>
        ) : (
          <ActionForm action={deleteAccount} submit="Delete my account forever" variant="danger" className="mt-5">
            <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3 max-w-2xl">
              <div>
                <label className="label" htmlFor="confirm">Type <span className="font-mono text-ink">DELETE</span> to confirm</label>
                <input id="confirm" name="confirm" required autoComplete="off" className="field" />
              </div>
              <div>
                <label className="label" htmlFor="del-password">Your password</label>
                <input id="del-password" name="password" type="password" required autoComplete="current-password" className="field" />
              </div>
            </div>
          </ActionForm>
        )}
        <p className="text-[12px] text-faint mt-4">Signed in as {user.email}.</p>
      </section>
    </>
  );
}
