import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { consumeTokenData } from "@/lib/auth";
import { mutate } from "@/lib/db";
import { audit } from "@/lib/audit";

export const metadata = { title: "Confirm your new email" };
export const dynamic = "force-dynamic";

/**
 * Applies a requested email change. Memberships, task assignments, notifications and authorship
 * are stored by email, so they move to the new address too; the audit log keeps the old one.
 */
export default async function VerifyEmail({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const t = await consumeTokenData(token, "email");
  const result = t?.data
    ? await mutate((db) => {
        const next = t.data!.toLowerCase();
        const u = db.users.find((x) => x.id === t.userId);
        if (!u) return { error: "This account no longer exists." };
        if (db.users.some((x) => x.email === next && x.id !== u.id)) return { error: "Another account started using that email in the meantime." };
        const old = u.email;
        const lo = old.toLowerCase();
        u.email = next;
        u.emailVerified = true;
        for (const c of db.crms) for (const m of c.members) if (m.email.toLowerCase() === lo) m.email = next;
        for (const list of Object.values(db.activities)) for (const a of list) {
          if (a.by === old) a.by = next;
          if (a.assignee === lo) a.assignee = next;
        }
        for (const f of db.files) if (f.by === old) f.by = next;
        for (const v of db.views) if (v.by === old) v.by = next;
        for (const n of db.notifications) if (n.email === lo) n.email = next;
        for (const mods of Object.values(db.records)) for (const recs of Object.values(mods)) for (const r of recs) if (r.createdBy === old) r.createdBy = next;
        return { old, next };
      })
    : { error: "This link has expired or was already used." };

  if ("next" in result && result.next) await audit(null, result.next, "email.changed", result.old!.replace(/(.).+@/, "$1•••@"));

  return "error" in result ? (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Email not changed</h1>
      <p className="text-muted mt-1.5 mb-8">{result.error} You can ask for a new link in Settings.</p>
      <Link href="/app/settings" className="text-ink font-medium underline underline-offset-4">Go to Settings</Link>
    </>
  ) : (
    <>
      <CheckCircle2 className="size-9 text-mint mb-4" />
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Email changed</h1>
      <p className="text-muted mt-1.5 mb-8">You now sign in with <span className="text-ink-2 font-medium">{result.next}</span>. Your CRMs and teams moved with you.</p>
      <Link href="/app/settings" className="text-ink font-medium underline underline-offset-4">Back to Settings</Link>
    </>
  );
}
