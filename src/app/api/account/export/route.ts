import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { read } from "@/lib/db";

/**
 * "Download my data": everything stored about the signed-in person as a JSON file.
 * CRM records belong to each CRM's owner, so they're exported from the CRM's Security tab instead.
 * Secrets (password hash, two-factor key, session ids) are never included.
 */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const db = read();
  const email = user.email.toLowerCase();
  const out = {
    exportedAt: new Date().toISOString(),
    account: { name: user.name, email: user.email, emailVerified: user.emailVerified !== false, twoFactor: user.mfaEnabled, createdAt: user.createdAt, preferences: user.prefs ?? {} },
    sessions: db.sessions.filter((s) => s.userId === user.id).map(({ createdAt, lastSeenAt, expiresAt, ip, userAgent }) => ({ createdAt, lastSeenAt, expiresAt, ip, userAgent })),
    crmsOwned: db.crms.filter((c) => c.ownerId === user.id).map((c) => ({ id: c.id, name: c.name, plan: c.plan, createdAt: c.createdAt })),
    memberships: db.crms.flatMap((c) => c.members.filter((m) => m.email.toLowerCase() === email).map((m) => ({ crm: c.name, role: m.role, addedAt: m.addedAt }))),
    notesAndTasksWritten: Object.values(db.activities).flat().filter((a) => a.by === user.email).map(({ kind, body, due, assignee, done, at }) => ({ kind, body, due, assignee, done, at })),
    tasksAssignedToMe: Object.values(db.activities).flat().filter((a) => a.assignee === email).map(({ body, due, done, by, at }) => ({ body, due, done, by, at })),
    notifications: db.notifications.filter((n) => n.email === email).map(({ text, at, read }) => ({ text, at, read: !!read })),
    activityLog: db.audit.filter((e) => e.actor === user.email).map(({ action, target, ip, at }) => ({ action, target, ip, at })),
  };
  await audit(null, user.email, "account.exported");
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="beyoncrm-my-data.json"`, "Cache-Control": "no-store" },
  });
}
