"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { id, mutate, now, read } from "@/lib/db";
import { hashPassword, verifyPassword, verifyTotp } from "@/lib/crypto";
import {
  clearFailures, clientIp, consumeToken, createSession, currentSession, destroySession, issueToken, recordFailure, throttled,
} from "@/lib/auth";
import { audit } from "@/lib/audit";
import { appUrl, isDev, sendMail } from "@/lib/mail";
import { sendVerification } from "@/lib/account";
import type { User } from "@/lib/types";

/** ok: success line. devLink: only in development when email isn't configured, so the flow can be finished locally. */
export type FormState = { error?: string; ok?: string; devLink?: string } | undefined;

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/app";
};

const Password = z.string().min(10, "Use at least 10 characters").max(200);

const SignupZ = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid work email"),
  password: Password,
});

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = SignupZ.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password } = parsed.data;
  if (read().users.some((u) => u.email === email)) return { error: "An account with this email already exists. Sign in instead." };
  const user: User = { id: id("usr_"), email, name, passwordHash: hashPassword(password), mfaEnabled: false, emailVerified: false, createdAt: now() };
  await mutate((db) => void db.users.push(user));
  await createSession(user.id, true);
  await audit(null, email, "account.created");
  await sendVerification(user);
  redirect(safeNext(fd.get("next")));
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const key = `${await clientIp()}|${email}`;
  if (throttled(key)) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const user = read().users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    await recordFailure(key);
    await audit(null, email || "unknown", "login.failed");
    return { error: "That email and password don't match." };
  }
  await clearFailures(key);
  if (user.suspended) {
    await audit(null, email, "login.suspended");
    return { error: "This account is suspended. Contact BeyonCRM support if you think this is a mistake." };
  }
  await createSession(user.id, !user.mfaEnabled);
  const next = safeNext(fd.get("next"));
  if (user.mfaEnabled) redirect(`/login/mfa?next=${encodeURIComponent(next)}`);
  await audit(null, email, "login.success");
  redirect(next);
}

export async function verifyMfa(_: FormState, fd: FormData): Promise<FormState> {
  const s = await currentSession();
  if (!s) redirect("/login");
  const key = `mfa|${s.user.id}`;
  if (throttled(key)) return { error: "Too many attempts. Wait 15 minutes and try again." };
  if (!s.user.mfaSecret || !verifyTotp(s.user.mfaSecret, String(fd.get("code") || ""))) {
    await recordFailure(key);
    return { error: "That code didn't work. Check your authenticator app and try again." };
  }
  await clearFailures(key);
  await mutate((db) => {
    const ses = db.sessions.find((x) => x.id === s.session.id);
    if (ses) ses.mfaPassed = true;
  });
  await audit(null, s.user.email, "login.success", undefined, { mfa: true });
  redirect(safeNext(fd.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

// ---- Password reset --------------------------------------------------------------

const RESET_SENT = "If an account exists for that email, we've sent a reset link. It expires in 1 hour.";

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter the email you signed up with." };
  // Each request counts towards the limit, so links can't be used to flood an inbox.
  const key = `reset|${await clientIp()}|${email}`;
  if (throttled(key)) return { error: "Too many requests. Wait 15 minutes and try again." };
  await recordFailure(key);
  const user = read().users.find((u) => u.email === email);
  // Same answer whether or not the account exists, so this can't be used to discover accounts.
  if (!user) return { ok: RESET_SENT };
  const token = await issueToken(user.id, "reset", 60);
  const link = `${await appUrl()}/reset?token=${token}`;
  const r = await sendMail({
    to: user.email,
    subject: "Reset your BeyonCRM password",
    text: `Hi ${user.name.split(" ")[0]},\n\nSomeone asked to reset the password for this account. If it was you, choose a new password here:\n\n${link}\n\nThe link works once and expires in 1 hour. If you didn't ask for this, you can ignore this email. Your password stays the same.`,
  });
  await audit(null, user.email, "password.reset_requested");
  return { ok: RESET_SENT, devLink: !r.sent && isDev() ? link : undefined };
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const password = Password.safeParse(String(fd.get("password") || ""));
  if (!password.success) return { error: password.error.issues[0].message };
  if (fd.get("password") !== fd.get("confirm")) return { error: "The two passwords don't match." };
  const userId = await consumeToken(String(fd.get("token") || ""), "reset");
  if (!userId) return { error: "This reset link has expired or was already used. Ask for a new one." };
  const user = await mutate((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (!u) return null;
    u.passwordHash = hashPassword(password.data);
    u.emailVerified = true; // they proved they own the inbox
    // Sign out everywhere: whoever knew the old password loses access.
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    return u;
  });
  if (!user) return { error: "This account no longer exists." };
  await clearFailures(`${await clientIp()}|${user.email}`);
  await audit(null, user.email, "password.reset");
  redirect("/login?reset=1");
}
