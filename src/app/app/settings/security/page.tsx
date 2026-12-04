import { Fingerprint, KeyRound, LogOut, MonitorSmartphone } from "lucide-react";
import { currentSession, requireUser } from "@/lib/auth";
import { userLocale } from "@/lib/crm";
import { read } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { MfaSetup } from "@/components/mfa-setup";
import { ago } from "@/components/crm-card";
import { Section } from "@/components/settings-section";
import { revokeOtherSessions, revokeSession } from "../../actions";
import { changePassword } from "../actions";

export const metadata = { title: "Password & security" };

function device(ua?: string) {
  if (!ua) return "Unknown device";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : /curl|node/i.test(ua) ? "Script" : "Browser";
  return os ? `${browser} on ${os}` : browser;
}

export default async function Security() {
  const user = await requireUser("/app/settings/security");
  const loc = userLocale(user);
  const current = (await currentSession())?.session.id;
  const sessions = read().sessions
    .filter((s) => s.userId === user.id && new Date(s.expiresAt) > new Date())
    .sort((a, b) => (a.id === current ? -1 : b.id === current ? 1 : b.lastSeenAt.localeCompare(a.lastSeenAt)));
  const others = sessions.filter((s) => s.id !== current).length;

  return (
    <>
      <Section title="Change password" icon={<KeyRound />} description="Other devices are signed out when you change it. You stay signed in here.">
        <ActionForm action={changePassword} submit="Change password">
          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 gap-3">
            <div>
              <label className="label" htmlFor="current">Current password</label>
              <input id="current" name="current" type="password" required autoComplete="current-password" className="field" />
            </div>
            <div>
              <label className="label" htmlFor="password">New password</label>
              <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" placeholder="At least 10 characters" className="field" />
            </div>
            <div>
              <label className="label" htmlFor="confirm">Type it again</label>
              <input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" className="field" />
            </div>
          </div>
        </ActionForm>
      </Section>

      <Section title="Two-factor authentication" icon={<Fingerprint />}
        badge={user.mfaEnabled ? <Badge tone="mint">On</Badge> : <Badge tone="amber">Off</Badge>}
        description="Ask for a code from your phone each time you sign in. Required before you can enforce it for a CRM team.">
        <MfaSetup enabled={user.mfaEnabled} />
      </Section>

      <section className="card p-6">
        <div className="flex flex-wrap items-center gap-2.5 mb-4">
          <MonitorSmartphone className="size-[18px] text-brand" />
          <h2 className="font-semibold">Active sessions</h2>
          <Badge>{sessions.length}</Badge>
          {others > 0 && (
            <form action={revokeOtherSessions} className="ml-auto">
              <Submit variant="secondary" confirm={{
                title: `Sign out ${others} other session${others === 1 ? "" : "s"}?`,
                body: "Every other device and browser signed in to this account will need to sign in again. You stay signed in here.",
                confirmLabel: "Sign out others",
              }}><LogOut className="size-3.5" /> Sign out all other sessions</Submit>
            </form>
          )}
        </div>
        <ul className="divide-y divide-line text-sm">
          {sessions.map((s) => (
            <li key={s.id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-ink-2">
                  <span className="truncate">{device(s.userAgent)}</span>
                  {s.id === current && <Badge tone="mint">This device</Badge>}
                </div>
                <div className="text-faint font-mono text-[12px]">{s.ip} · signed in {formatDate(s.createdAt, loc)} · active {ago(s.lastSeenAt)}</div>
              </div>
              {s.id !== current && (
                <form action={revokeSession.bind(null, s.id)}>
                  <Submit variant="ghost" confirm={{ title: "Sign out this session?", body: `${device(s.userAgent)} (${s.ip}) will need to sign in again.`, confirmLabel: "Sign out" }}>Sign out</Submit>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
