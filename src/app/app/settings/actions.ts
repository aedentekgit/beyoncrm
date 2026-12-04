"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clearFailures, clientIp, currentSession, destroySession, issueToken, recordFailure, requireUser, throttled } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { mutate, read } from "@/lib/db";
import { isDateFormat, isTimeZone } from "@/lib/format";
import { appUrl, isDev, sendMail } from "@/lib/mail";

export type SettingsState = { error?: string; ok?: string; link?: string } | undefined;

const refresh = () => revalidatePath("/app", "layout");

/** Wrong-password attempts on settings forms count towards the same lockout as sign-in. */
async function checkPassword(userId: string, email: string, password: string): Promise<string | null> {
  const key = `${await clientIp()}|${email}`;
  if (throttled(key)) return "Too many attempts. Wait 15 minutes and try again.";
  const u = read().users.find((x) => x.id === userId);
  if (!u || !verifyPassword(password, u.passwordHash)) {
    await recordFailure(key);
    return "That password isn't right.";
  }
  await clearFailures(key);
  return null;
}

// ---- Profile ---------------------------------------------------------------------------

export async function updateProfile(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await requireUser("/app/settings");
  const name = String(fd.get("name") || "").trim().replace(/\s+/g, " ");
  if (name.length < 2) return { error: "Enter your name." };
  if (name.length > 80) return { error: "Keep your name under 80 characters." };
  if (name === user.name) return { ok: "Saved" };
  await mutate((db) => { const u = db.users.find((x) => x.id === user.id); if (u) u.name = name; });
  await audit(null, user.email, "profile.updated");
  refresh();
  return { ok: "Saved" };
}

/** Sends a confirmation link to the new address. Nothing changes until it is opened. */
export async function requestEmailChange(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await requireUser("/app/settings");
  const next = String(fd.get("email") || "").trim().toLowerCase();
  if (!z.string().email().safeParse(next).success) return { error: "Enter a valid email address." };
  if (next === user.email) return { error: "That's already your email." };
  const bad = await checkPassword(user.id, user.email, String(fd.get("password") || ""));
  if (bad) return { error: bad };
  if (read().users.some((u) => u.email === next)) return { error: "Another account already uses that email." };
  const token = await issueToken(user.id, "email", 60, next);
  const link = `${await appUrl()}/verify-email?token=${token}`;
  const r = await sendMail({
    to: next,
    subject: "Confirm your new email for BeyonCRM",
    text: `Hi ${user.name.split(" ")[0]},\n\nConfirm that you want to use this address for your BeyonCRM account (it replaces ${user.email}).\n\n${link}\n\nThe link works once and expires in 1 hour. If you didn't ask for this, ignore this email.`,
  });
  // Let the current address know, in case someone else is trying to take the account.
  await sendMail({
    to: user.email,
    subject: "Your BeyonCRM email is being changed",
    text: `Someone signed in to your account asked to change its email to ${next}. If that was you, nothing else to do. If not, change your password now and sign out other sessions in Settings › Security.`,
  });
  await audit(null, user.email, "email.change_requested", next.replace(/(.).+@/, "$1•••@"));
  if (r.sent) return { ok: `We sent a confirmation link to ${next}. Your email changes when you open it.` };
  return isDev() ? { ok: "Email isn't configured in development. Open this link to confirm:", link } : { error: "We couldn't send the confirmation email. Try again later." };
}

// ---- Security ---------------------------------------------------------------------------

export async function changePassword(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await requireUser("/app/settings/security");
  const current = String(fd.get("current") || "");
  const next = String(fd.get("password") || "");
  if (next.length < 10) return { error: "Use at least 10 characters for the new password." };
  if (next.length > 200) return { error: "That password is too long." };
  if (next !== fd.get("confirm")) return { error: "The two new passwords don't match." };
  if (next === current) return { error: "Choose a password you haven't used here." };
  const bad = await checkPassword(user.id, user.email, current);
  if (bad) return { error: bad === "That password isn't right." ? "Your current password isn't right." : bad };
  const keep = (await currentSession())?.session.id;
  let others = 0;
  await mutate((db) => {
    const u = db.users.find((x) => x.id === user.id);
    if (u) u.passwordHash = hashPassword(next);
    // Whoever knew the old password loses access everywhere except here.
    const before = db.sessions.length;
    db.sessions = db.sessions.filter((s) => s.userId !== user.id || s.id === keep);
    others = before - db.sessions.length;
  });
  await audit(null, user.email, "password.changed", undefined, { signedOutSessions: others });
  await sendMail({ to: user.email, subject: "Your BeyonCRM password was changed", text: `Your password was just changed${others ? ` and ${others} other session${others === 1 ? " was" : "s were"} signed out` : ""}. If this wasn't you, reset your password now from the sign-in page.` });
  refresh();
  return { ok: others ? `Password changed. ${others} other session${others === 1 ? " was" : "s were"} signed out.` : "Password changed." };
}

// ---- Notifications and preferences -------------------------------------------------------------

export async function saveNotifications(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await requireUser("/app/settings/notifications");
  const emailOnTask = fd.get("emailOnTask") === "on";
  await mutate((db) => { const u = db.users.find((x) => x.id === user.id); if (u) u.prefs = { ...u.prefs, emailOnTask }; });
  refresh();
  return { ok: "Saved" };
}

export async function savePreferences(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await requireUser("/app/settings/preferences");
  const dateFormat = fd.get("dateFormat");
  const timeZone = fd.get("timeZone");
  if (!isDateFormat(dateFormat)) return { error: "Pick a date format." };
  if (!isTimeZone(timeZone)) return { error: "Pick a time zone." };
  await mutate((db) => { const u = db.users.find((x) => x.id === user.id); if (u) u.prefs = { ...u.prefs, dateFormat, timeZone }; });
  refresh();
  return { ok: "Saved" };
}

// ---- Delete account ---------------------------------------------------------------------------

export async function deleteAccount(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const user = await requireUser("/app/settings/account");
  if (String(fd.get("confirm") || "").trim() !== "DELETE") return { error: "Type DELETE in capitals to confirm." };
  const bad = await checkPassword(user.id, user.email, String(fd.get("password") || ""));
  if (bad) return { error: bad };
  const owned = read().crms.filter((c) => c.ownerId === user.id);
  if (owned.length) {
    return { error: `You still own ${owned.map((c) => c.name).join(", ")}. Transfer each one to a teammate or delete it first (in the CRM's General settings).` };
  }
  const email = user.email.toLowerCase();
  await audit(null, user.email, "account.deleted");
  await mutate((db) => {
    for (const c of db.crms) c.members = c.members.filter((m) => m.email.toLowerCase() !== email);
    db.users = db.users.filter((u) => u.id !== user.id);
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    db.tokens = db.tokens.filter((t) => t.userId !== user.id);
    db.notifications = db.notifications.filter((n) => n.email !== email);
    db.views = db.views.filter((v) => v.by !== user.email || v.shared);
  });
  await destroySession();
  redirect("/?account=deleted");
}
