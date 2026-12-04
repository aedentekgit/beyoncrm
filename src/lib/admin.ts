import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { audit } from "./audit";
import { hmac, safeEqual, sha256, verifyEnvPassword, verifyTotp } from "./crypto";
import { DEFAULT_LOCALE, isTimeZone, type DateFormat } from "./format";

/**
 * The product owner's admin sign-in. It is separate from customer accounts: no sign-up, no row
 * in the users list. The login lives only in the server's environment (written by
 * `npm run admin:setup`):
 *   BEYONCRM_ADMIN_EMAIL          who signs in
 *   BEYONCRM_ADMIN_PASSWORD_HASH  scrypt hash of the password (never the password itself)
 *   BEYONCRM_ADMIN_TOTP_SECRET    authenticator-app secret for two-factor (recommended)
 *   BEYONCRM_ADMIN_TIMEZONE       time zone for dates in the dashboard (optional)
 * With no email or hash set, /admin doesn't exist (404).
 */
export interface Admin { email: string }

export const ADMIN_COOKIE = "bcrm_admin";
const SESSION_HOURS = 12;

const env = () => ({
  email: (process.env.BEYONCRM_ADMIN_EMAIL || "").trim().toLowerCase(),
  hash: (process.env.BEYONCRM_ADMIN_PASSWORD_HASH || "").trim(),
  totp: (process.env.BEYONCRM_ADMIN_TOTP_SECRET || "").trim(),
});

export const adminConfigured = () => { const e = env(); return !!e.email && !!e.hash; };
export const adminTwoFactor = () => !!env().totp;

/** How the dashboard shows dates: BEYONCRM_ADMIN_TIMEZONE, day-first. */
export function adminLocale(): { dateFormat: DateFormat; timeZone: string } {
  const tz = process.env.BEYONCRM_ADMIN_TIMEZONE;
  return { dateFormat: "dmy", timeZone: tz && isTimeZone(tz) ? tz : DEFAULT_LOCALE.timeZone };
}

/**
 * A session cookie needs no database row: it carries the email and expiry, signed with a key
 * derived from the master key. It also carries a fingerprint of the current password hash and
 * 2FA secret, so changing either (by re-running admin:setup) signs out every admin session.
 */
const fingerprint = () => sha256(`${env().hash}|${env().totp}`).slice(0, 16);

function makeToken(email: string) {
  const payload = `${email}|${Date.now() + SESSION_HOURS * 3_600_000}|${fingerprint()}`;
  return `${Buffer.from(payload).toString("base64url")}.${hmac("admin-session", payload)}`;
}

function readToken(token: string | undefined): Admin | null {
  if (!token || !adminConfigured()) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const payload = Buffer.from(body, "base64url").toString();
  if (!safeEqual(sig, hmac("admin-session", payload))) return null;
  const [email, exp, fp] = payload.split("|");
  if (email !== env().email || Number(exp) < Date.now() || fp !== fingerprint()) return null;
  return { email };
}

export async function currentAdmin(): Promise<Admin | null> {
  return readToken((await cookies()).get(ADMIN_COOKIE)?.value);
}

/** For dashboard pages: not configured → 404; not signed in → the admin sign-in page. */
export async function requireAdmin(next = "/admin"): Promise<Admin> {
  if (!adminConfigured()) notFound();
  const admin = await currentAdmin();
  if (!admin) redirect(`/admin/login?next=${encodeURIComponent(next)}`);
  return admin;
}

/** For admin actions: the same check, but it never redirects. */
export async function requireAdminAction(): Promise<Admin> {
  const admin = adminConfigured() ? await currentAdmin() : null;
  if (!admin) throw new Error("Your admin session has ended. Sign in again.");
  return admin;
}

/** Checks the admin login. Returns an error message, or null when it's right. */
export function checkAdminLogin(email: string, password: string, code: string): string | null {
  const e = env();
  if (!adminConfigured()) return "Admin sign-in isn't set up on this server.";
  // Check everything, then answer the same way whatever was wrong, so nothing is revealed.
  const emailOk = safeEqual(sha256(email.trim().toLowerCase()), sha256(e.email));
  const passOk = verifyEnvPassword(password, e.hash);
  const codeOk = !e.totp || verifyTotp(e.totp, code);
  if (!emailOk || !passOk) return "That email and password don't match.";
  if (!codeOk) return e.totp && !code.trim() ? "Enter the 6-digit code from your authenticator app." : "That code didn't work. Use the newest one in your authenticator app.";
  return null;
}

export async function startAdminSession(email: string) {
  (await cookies()).set(ADMIN_COOKIE, makeToken(email.trim().toLowerCase()), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endAdminSession() {
  (await cookies()).set(ADMIN_COOKIE, "", { path: "/admin", maxAge: 0 });
}

/** Every admin action lands in the audit log as "admin.<action>", with no CRM attached. */
export function adminAudit(admin: Admin, action: string, target?: string, meta?: Record<string, unknown>) {
  return audit(null, admin.email, `admin.${action}`, target, meta);
}
