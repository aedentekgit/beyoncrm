import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp, currentSession, roleFor } from "./auth";
import { crmByHost, crmBySlug, ipAllowed } from "./crm";
import { mutate } from "./db";
import { applyRetention } from "./retention";
import type { Crm, User } from "./types";
import type { Role } from "./crm";

export type { Role };

export async function resolveCrm(slug: string): Promise<{ crm: Crm | undefined; base: string }> {
  if (slug === "__host__") {
    const host = (await headers()).get("x-bcrm-host") || "";
    return { crm: crmByHost(host), base: "" };
  }
  return { crm: crmBySlug(slug), base: `/s/${slug}` };
}

export type Access =
  | { ok: true; crm: Crm; user: User; role: Role; base: string }
  | { ok: false; reason: "not_found" | "ip" | "mfa" | "no_access" | "not_live" | "suspended"; crm?: Crm; base: string; user?: User };

export async function runtimeAccess(slug: string, path = ""): Promise<Access> {
  const { crm, base } = await resolveCrm(slug);
  if (!crm) return { ok: false, reason: "not_found", base };
  if (crm.suspended) return { ok: false, reason: "suspended", crm, base };
  // A Custom CRM is its own app (with its own sign-in): its BeyonCRM address forwards to it once published.
  if (crm.kind === "custom") {
    if (crm.app?.liveUrl && crm.status === "live") redirect(crm.app.liveUrl);
    return { ok: false, reason: "not_live", crm, base };
  }
  if (!ipAllowed(crm.security.ipAllowlist, await clientIp())) return { ok: false, reason: "ip", crm, base };
  const s = await currentSession();
  if (!s) redirect(`${base}/login?next=${encodeURIComponent(base + path || "/")}`);
  if (s.user.mfaEnabled && !s.session.mfaPassed) redirect(`/login/mfa?next=${encodeURIComponent(base + path)}`);
  // Idle timeout, per CRM.
  const idleMs = Date.now() - new Date(s.session.lastSeenAt).getTime();
  if (idleMs > crm.security.sessionTimeoutMin * 60_000) {
    await mutate((db) => void (db.sessions = db.sessions.filter((x) => x.id !== s.session.id)));
    redirect(`${base}/login?next=${encodeURIComponent(base + path)}&expired=1`);
  }
  if (idleMs > 60_000) await mutate((db) => { const x = db.sessions.find((y) => y.id === s.session.id); if (x) x.lastSeenAt = new Date().toISOString(); });
  await applyRetention(crm);
  const role = roleFor(crm, s.user);
  if (!role) return { ok: false, reason: "no_access", crm, base, user: s.user };
  if (crm.security.requireMfa && !s.user.mfaEnabled) return { ok: false, reason: "mfa", crm, base, user: s.user };
  if (crm.status !== "live" && role !== "owner" && role !== "admin") return { ok: false, reason: "not_live", crm, base, user: s.user };
  return { ok: true, crm, user: s.user, role, base };
}

export const canEdit = (r: Role) => r !== "viewer";

