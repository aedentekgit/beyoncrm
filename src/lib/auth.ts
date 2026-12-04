import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { id, mutate, now, read } from "./db";
import { randomToken, sha256, sign, unsign } from "./crypto";
import type { AuthToken, Crm, Session, User } from "./types";
import { isLocked, nextAttempt, pruneAttempts } from "./jobs-core";

export const SESSION_COOKIE = "bcrm_session";
const SESSION_DAYS = 14;

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "127.0.0.1").trim();
}

export async function createSession(userId: string, mfaPassed: boolean): Promise<void> {
  const h = await headers();
  const ip = await clientIp();
  const s: Session = {
    id: id("ses_"),
    userId,
    createdAt: now(),
    lastSeenAt: now(),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5).toISOString(),
    mfaPassed,
    ip,
    userAgent: h.get("user-agent")?.slice(0, 200),
  };
  await mutate((db) => {
    db.sessions = db.sessions.filter((x) => new Date(x.expiresAt) > new Date());
    db.sessions.push(s);
  });
  (await cookies()).set(SESSION_COOKIE, sign(s.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const sid = unsign(jar.get(SESSION_COOKIE)?.value);
  if (sid) await mutate((db) => void (db.sessions = db.sessions.filter((s) => s.id !== sid)));
  jar.delete(SESSION_COOKIE);
}

export async function currentSession(): Promise<{ session: Session; user: User } | null> {
  const sid = unsign((await cookies()).get(SESSION_COOKIE)?.value);
  if (!sid) return null;
  const db = read();
  const session = db.sessions.find((s) => s.id === sid);
  if (!session || new Date(session.expiresAt) < new Date()) return null;
  const user = db.users.find((u) => u.id === session.userId);
  // A suspended account is treated as signed out everywhere, at once.
  if (!user || user.suspended) return null;
  return { session, user };
}

/** A fully signed-in user (password + MFA when enabled). */
export async function getUser(): Promise<User | null> {
  const s = await currentSession();
  if (!s) return null;
  if (s.user.mfaEnabled && !s.session.mfaPassed) return null;
  return s.user;
}

export async function requireUser(next = "/app"): Promise<User> {
  const s = await currentSession();
  if (!s || (s.user.mfaEnabled && !s.session.mfaPassed)) {
    redirect(s && !s.session.mfaPassed ? `/login/mfa?next=${encodeURIComponent(next)}` : `/login?next=${encodeURIComponent(next)}`);
  }
  if (Date.now() - new Date(s.session.lastSeenAt).getTime() > 60_000) {
    await mutate((db) => { const x = db.sessions.find((y) => y.id === s.session.id); if (x) x.lastSeenAt = new Date().toISOString(); });
  }
  return s.user;
}

export function roleFor(crm: Crm, user: User): "owner" | "admin" | "editor" | "viewer" | null {
  if (crm.ownerId === user.id) return "owner";
  return crm.members.find((m) => m.email.toLowerCase() === user.email.toLowerCase())?.role ?? null;
}

export async function requireCrmOwner(crmId: string): Promise<{ user: User; crm: Crm }> {
  const user = await requireUser(`/app/crm/${crmId}`);
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm || (crm.ownerId !== user.id && roleFor(crm, user) !== "admin")) redirect("/app");
  return { user, crm };
}

// ---- One-time tokens (password reset, email verification) ---------------------
// The raw token only ever exists in the emailed link; the database keeps its SHA-256.

export async function issueToken(userId: string, kind: AuthToken["kind"], ttlMinutes: number, data?: string): Promise<string> {
  const raw = randomToken(32);
  const t: AuthToken = { hash: sha256(raw), userId, kind, data, createdAt: now(), expiresAt: new Date(Date.now() + ttlMinutes * 60_000).toISOString() };
  await mutate((db) => {
    // Drop expired tokens and any older token of the same kind for this user: only the newest link works.
    db.tokens = db.tokens.filter((x) => new Date(x.expiresAt) > new Date() && !(x.userId === userId && x.kind === kind));
    db.tokens.push(t);
  });
  return raw;
}

/** The user a still-valid token belongs to, without using it up. */
export function peekToken(raw: string, kind: AuthToken["kind"]): User | null {
  if (!raw) return null;
  const db = read();
  const t = db.tokens.find((x) => x.hash === sha256(raw) && x.kind === kind);
  if (!t || new Date(t.expiresAt) < new Date()) return null;
  return db.users.find((u) => u.id === t.userId) ?? null;
}

/** Uses up a token. Returns its user id if it was valid. */
export async function consumeToken(raw: string, kind: AuthToken["kind"]): Promise<string | null> {
  return (await consumeTokenData(raw, kind))?.userId ?? null;
}

/** Uses up a token. Returns its user id and data if it was valid. */
export async function consumeTokenData(raw: string, kind: AuthToken["kind"]): Promise<{ userId: string; data?: string } | null> {
  if (!raw) return null;
  const hash = sha256(raw);
  return mutate((db) => {
    const t = db.tokens.find((x) => x.hash === hash && x.kind === kind);
    if (!t) return null;
    db.tokens = db.tokens.filter((x) => x !== t);
    return new Date(t.expiresAt) > new Date() ? { userId: t.userId, data: t.data } : null;
  });
}

// ---- Login throttling (per IP + email, in memory) -----------------------------
/** Sign-in throttling, stored in the database so a restart doesn't reset a lockout. */
export function throttled(key: string): boolean {
  return isLocked(read().throttle?.[key]);
}

export async function recordFailure(key: string) {
  await mutate((db) => {
    db.throttle ??= {};
    pruneAttempts(db.throttle);
    db.throttle[key] = nextAttempt(db.throttle[key]);
  });
}

export async function clearFailures(key: string) {
  if (!read().throttle?.[key]) return;
  await mutate((db) => void delete db.throttle?.[key]);
}
