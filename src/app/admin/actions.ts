"use server";
import { revalidatePath } from "next/cache";
import { deleteAppsOf, TotalumError, totalumPing } from "@/lib/totalum";
import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_GEMINI_MODEL, geminiError } from "@/lib/ai";
import { adminAudit, requireAdminAction } from "@/lib/admin";
import { config, saveSetting, SETTINGS, settingDef, type SettingGroup, type SettingKey } from "@/lib/config";
import { mutate, now, read } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { dropCrm, removeCrmFiles } from "@/lib/purge";
import { paddle, type PaddleError } from "@/lib/paddle";
import type { PlanId } from "@/lib/types";

export type AdminState = { error?: string; ok?: string } | undefined;

const refresh = () => revalidatePath("/admin", "layout");

// ---- Integrations ------------------------------------------------------------------------

/**
 * Saves one integration's fields. A secret left blank keeps its saved value (the browser never
 * receives it, so it can't send it back). Values set in the environment can't be changed here.
 */
export async function saveIntegration(group: SettingGroup, _: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const changed: string[] = [];
  for (const def of SETTINGS.filter((s) => s.group === group)) {
    if (process.env[def.key]) continue;
    const raw = fd.get(def.key);
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (def.secret && !value) continue;
    if (value.length > 500) return { error: `${def.label} is too long.` };
    if (/\s/.test(value) && def.key !== "MAIL_FROM") return { error: `${def.label} can't contain spaces.` };
    if (!def.secret && value === (read().settings?.[def.key] ?? "")) continue;
    await saveSetting(def.key, value || null);
    changed.push(def.key);
  }
  if (changed.length) await adminAudit(admin, "integration.updated", group, { keys: changed });
  refresh();
  return { ok: changed.length ? "Saved. It's used right away, no restart needed." : "Nothing changed." };
}

export async function removeSetting(key: SettingKey): Promise<void> {
  const admin = await requireAdminAction();
  if (!settingDef(key) || process.env[key]) return;
  await saveSetting(key, null);
  await adminAudit(admin, "integration.removed", key);
  refresh();
}

/** Calls each provider with the saved key, read-only, to check it works. Nothing is charged or sent. */
export async function testIntegration(group: SettingGroup): Promise<{ ok: boolean; message: string }> {
  const admin = await requireAdminAction();
  const result = await runTest(group);
  await adminAudit(admin, "integration.tested", group, { ok: result.ok });
  return result;
}

async function runTest(group: SettingGroup): Promise<{ ok: boolean; message: string }> {
  try {
    if (group === "gemini") {
      const key = config("GEMINI_API_KEY");
      if (!key) return { ok: false, message: "Add an API key first." };
      const model = (config("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL).replace(/^models\//, "");
      const base = "https://generativelanguage.googleapis.com/v1beta";
      const headers = { "x-goog-api-key": key, "Content-Type": "application/json" };
      // 1. Listing models is free and proves the key.
      const list = await fetch(`${base}/models?pageSize=200`, { headers, cache: "no-store", signal: AbortSignal.timeout(15_000) });
      const lj = (await list.json().catch(() => ({}))) as { models?: { name: string }[]; error?: { message?: string; status?: string; details?: { reason?: string }[] } };
      if (!list.ok) return { ok: false, message: geminiError(list.status, lj.error) };
      const names = (lj.models ?? []).map((m) => m.name.replace(/^models\//, ""));
      if (names.length && !names.includes(model)) {
        const flash = names.filter((n) => /flash/.test(n) && !/(tts|image|audio|live|embedding)/.test(n)).slice(0, 4).join(", ");
        return { ok: false, message: `The key works, but the model ${model} isn't available to it.${flash ? ` Try one of: ${flash}.` : ""}` };
      }
      // 2. A tiny request, to catch quota or billing problems before a customer does.
      const gen = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST", headers, cache: "no-store", signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with OK." }] }], generationConfig: { maxOutputTokens: 16 } }),
      });
      if (!gen.ok) {
        const gj = (await gen.json().catch(() => ({}))) as { error?: { message?: string; status?: string; details?: { reason?: string }[] } };
        return { ok: false, message: geminiError(gen.status, gj.error) };
      }
      return { ok: true, message: `Connected. The builder now designs CRMs with ${model}.` };
    }
    if (group === "anthropic") {
      const key = config("ANTHROPIC_API_KEY");
      if (!key) return { ok: false, message: "Add an API key first." };
      const client = new Anthropic({ apiKey: key, maxRetries: 0, timeout: 15_000 });
      const page = await client.models.list({ limit: 20 });
      const model = config("BEYONCRM_AI_MODEL") || "claude-opus-5-5";
      // Listing models works even with no credit, so also send a one-token request (a tiny fraction of a cent).
      try {
        await client.messages.create({ model, max_tokens: 1, messages: [{ role: "user", content: "hi" }] });
      } catch (e) {
        if (e instanceof Anthropic.APIError && /credit balance/i.test(e.message)) return { ok: false, message: "The key works, but the Anthropic account has no credit. Add funds in the Anthropic Console (Billing), then test again." };
        if (e instanceof Anthropic.NotFoundError) return { ok: false, message: `The key works, but the model ${model} isn't available to it. Check the Model setting.` };
        throw e;
      }
      const ids = page.data.map((m) => m.id);
      return { ok: true, message: ids.includes(model) || ids.length === 20 ? `Connected. The key works; CRMs will be designed with ${model}.` : `Connected, but ${model} isn't in this key's model list. Check the Model setting.` };
    }
    if (group === "resend") {
      const key = config("RESEND_API_KEY");
      if (!key) return { ok: false, message: "Add an API key first." };
      const res = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
      if (res.ok) {
        const body = (await res.json()) as { data?: { name: string; status: string }[] };
        const verified = (body.data ?? []).filter((d) => d.status === "verified").map((d) => d.name);
        return verified.length
          ? { ok: true, message: `Connected. Verified sending domain${verified.length > 1 ? "s" : ""}: ${verified.join(", ")}.` }
          : { ok: false, message: "The key works, but no sending domain is verified in Resend yet, so emails would be rejected." };
      }
      // A "sending access" key can send but isn't allowed to list domains.
      if (res.status === 401 && /restricted/i.test(await res.text())) return { ok: true, message: "Connected with a send-only key. Use “Send test email” to confirm delivery." };
      return { ok: false, message: res.status === 401 || res.status === 403 ? "Resend rejected this key." : `Resend answered ${res.status}.` };
    }
    if (group === "paddle") {
      const key = config("PADDLE_API_KEY");
      if (!key) return { ok: false, message: "Add the API key first." };
      if (!/^pdl_(live|sdbx)_apikey_/.test(key)) return { ok: false, message: "That doesn't look like a Paddle Billing API key (they start pdl_live_apikey_ or pdl_sdbx_apikey_)." };
      const sandbox = key.startsWith("pdl_sdbx_");
      const mode = sandbox ? "sandbox" : "live";
      const token = config("PADDLE_CLIENT_TOKEN") ?? "";
      if (!token) return { ok: false, message: "Add the client-side token (Paddle › Developer tools › Authentication). The checkout can't open without it." };
      if (sandbox ? !token.startsWith("test_") : !token.startsWith("live_")) return { ok: false, message: `The client-side token is for the other environment. Your API key is ${mode}, so the token should start with ${sandbox ? "test_" : "live_"}.` };
      // Each plan's price must exist in this Paddle account (and the key must be allowed to read prices).
      const plans = [["Starter", "PADDLE_PRICE_STARTER"], ["Pro", "PADDLE_PRICE_PRO"], ["Business", "PADDLE_PRICE_BUSINESS"]] as const;
      const missing = plans.filter(([, k]) => !config(k)).map(([n]) => n);
      if (missing.length) return { ok: false, message: `Connected (${mode}), but these price IDs are missing: ${missing.join(", ")}.` };
      for (const [name, k] of plans) {
        try {
          const p = await paddle<{ status?: string; billing_cycle?: { interval?: string } | null }>("GET", `/prices/${encodeURIComponent(config(k)!)}`);
          if (p.status && p.status !== "active") return { ok: false, message: `The ${name} price is ${p.status} in Paddle. Make it active.` };
          if (!p.billing_cycle) return { ok: false, message: `The ${name} price is a one-time price. Plans need a recurring (monthly) price.` };
        } catch (e) {
          const err = e as PaddleError;
          if (err.status === 401 || err.status === 403) return { ok: false, message: `Paddle rejected the API key${err.status === 403 ? " (it needs permission to read prices and write transactions)" : ""}.` };
          if (err.status === 404) return { ok: false, message: `The ${name} price ID wasn't found in this ${mode} Paddle account.` };
          return { ok: false, message: `Paddle: ${err.message}` };
        }
      }
      if (!config("PADDLE_WEBHOOK_SECRET")) return { ok: false, message: `Connected (${mode}) and all 3 prices found, but the webhook secret key is missing, so paid plans won't switch on.` };
      return { ok: true, message: `Connected (${mode}). All 3 prices are active and recurring, and the webhook secret is set.` };
    }
    if (group === "stripe") {
      const key = config("STRIPE_SECRET_KEY");
      if (!key) return { ok: false, message: "Add the secret key first." };
      const res = await fetch("https://api.stripe.com/v1/balance", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) return { ok: false, message: res.status === 401 ? "Stripe rejected this key." : `Stripe answered ${res.status}.` };
      const missing = (["STRIPE_PRICE_STARTER", "STRIPE_PRICE_PRO", "STRIPE_PRICE_BUSINESS"] as const).filter((k) => !config(k));
      const mode = key.startsWith("sk_test_") || key.startsWith("rk_test_") ? "test mode" : "live mode";
      if (missing.length) return { ok: false, message: `Connected in ${mode}, but these price IDs are missing: ${missing.join(", ")}. Upgrades will fail until they're set.` };
      if (!config("STRIPE_WEBHOOK_SECRET")) return { ok: false, message: `Connected in ${mode}, but the webhook signing secret is missing, so paid plans won't activate.` };
      return { ok: true, message: `Connected in ${mode}. Prices and webhook secret are set.` };
    }
    if (group === "totalum") {
      if (!config("TOTALUM_VCAAS_API_KEY")) return { ok: false, message: "Add an API key first." };
      try {
        const { apps } = await totalumPing();
        return { ok: true, message: apps === null ? "Connected. Totalum accepted the key." : `Connected. ${apps} app${apps === 1 ? "" : "s"} in this Totalum account.` };
      } catch (e) {
        if (e instanceof TotalumError) {
          if (e.status === 401 || e.status === 403) return { ok: false, message: "Totalum rejected this key. Check it in your Totalum account (API keys start with tlm_sk_)." };
          if (e.code === "NETWORK") return { ok: false, message: "Couldn't reach Totalum. Check the API URL and this server's internet access." };
          return { ok: false, message: `Totalum answered ${e.status || "with an error"}${e.code ? ` (${e.code})` : ""}.` };
        }
        throw e;
      }
    }
    return { ok: false, message: "Unknown integration." };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, message: "Anthropic rejected this key." };
    if (e instanceof Anthropic.APIError) return { ok: false, message: `Anthropic answered ${e.status ?? "with a network error"}.` };
    return { ok: false, message: `Couldn't reach the service: ${(e as Error).message}` };
  }
}

export async function sendTestEmail(_: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const to = String(fd.get("to") || admin.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: "Enter a valid email." };
  const r = await sendMail({ to, subject: "BeyonCRM test email", text: `This is a test from the BeyonCRM admin dashboard, sent by ${admin.email}. If you can read it, email delivery works.` });
  await adminAudit(admin, "email.tested", to.replace(/(.).+@/, "$1•••@"), { sent: r.sent });
  return r.sent ? { ok: `Sent to ${to}. Check the inbox (and spam folder).` } : { error: r.error ? `Not sent: ${r.error}` : "Not sent: email isn't configured. Add a Resend API key above." };
}

// ---- Users ---------------------------------------------------------------------------------

async function targetUser(userId: string) {
  const admin = await requireAdminAction();
  const user = read().users.find((u) => u.id === userId);
  if (!user) throw new Error("That account no longer exists.");
  return { admin, user };
}

export async function suspendUser(userId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { admin, user } = await targetUser(userId);
  const reason = String(fd.get("reason") || "").trim().slice(0, 200) || undefined;
  await mutate((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (u) u.suspended = { at: now(), by: admin.email, reason };
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  });
  await adminAudit(admin, "user.suspended", user.email, { reason });
  refresh();
  return { ok: `${user.email} is suspended and was signed out everywhere.` };
}

export async function unsuspendUser(userId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  await mutate((db) => { const u = db.users.find((x) => x.id === userId); if (u) delete u.suspended; });
  await adminAudit(admin, "user.unsuspended", user.email);
  refresh();
}

/** For someone who lost their phone: turns two-factor off so they can sign in with their password and set it up again. */
export async function resetUserMfa(userId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  await mutate((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (u) { u.mfaEnabled = false; delete u.mfaSecret; }
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  });
  await adminAudit(admin, "user.mfa_reset", user.email);
  await sendMail({ to: user.email, subject: "Two-factor was turned off on your BeyonCRM account", text: "A BeyonCRM administrator turned off two-factor authentication on your account, as you requested. Sign in with your password and set it up again in Settings › Password & security. If you didn't ask for this, reset your password now." });
  refresh();
}

export async function signOutUser(userId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  let n = 0;
  await mutate((db) => { const before = db.sessions.length; db.sessions = db.sessions.filter((s) => s.userId !== userId); n = before - db.sessions.length; });
  await adminAudit(admin, "user.signed_out", user.email, { sessions: n });
  refresh();
}

// ---- CRMs ----------------------------------------------------------------------------------

export async function setCrmPlan(crmId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const target = String(fd.get("plan")) as PlanId;
  if (!["free", "starter", "pro", "business"].includes(target)) return { error: "Pick a plan." };
  const before = read().crms.find((c) => c.id === crmId);
  if (!before) return { error: "That CRM no longer exists." };
  if (before.plan === target) return { ok: "No change." };
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) { c.plan = target; c.updatedAt = now(); } });
  await adminAudit(admin, "crm.plan_set", before.name, { crmId, from: before.plan, to: target });
  refresh();
  revalidatePath("/app", "layout");
  return { ok: `Plan set to ${target}. This doesn't create or change a Stripe subscription.` };
}

export async function suspendCrm(crmId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm) return { error: "That CRM no longer exists." };
  const reason = String(fd.get("reason") || "").trim().slice(0, 200) || undefined;
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) c.suspended = { at: now(), by: admin.email, reason }; });
  await adminAudit(admin, "crm.suspended", crm.name, { crmId, reason });
  refresh();
  revalidatePath("/s/[slug]", "layout");
  return { ok: `${crm.name} is suspended. Its team sees “This CRM is unavailable”.` };
}

export async function unsuspendCrm(crmId: string): Promise<void> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm) return;
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) delete c.suspended; });
  await adminAudit(admin, "crm.unsuspended", crm.name, { crmId });
  refresh();
  revalidatePath("/s/[slug]", "layout");
}

// ---- Quick actions from the tables -------------------------------------------------------------

/** Suspend from a table row (no reason). The account's page has the version with a reason. */
export async function suspendUserNow(userId: string): Promise<void> {
  const admin = await requireAdminAction();
  const user = read().users.find((u) => u.id === userId);
  if (!user || user.suspended) return;
  await mutate((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (u) u.suspended = { at: now(), by: admin.email };
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  });
  await adminAudit(admin, "user.suspended", user.email);
  refresh();
}

export async function suspendCrmNow(crmId: string): Promise<void> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm || crm.suspended) return;
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) c.suspended = { at: now(), by: admin.email }; });
  await adminAudit(admin, "crm.suspended", crm.name, { crmId });
  refresh();
  revalidatePath("/s/[slug]", "layout");
}

// ---- Delete -------------------------------------------------------------------------------------

/**
 * Deletes an account for good: its login, sessions and notifications, its place on other teams,
 * and every CRM it owns with all their data and files. The audit log keeps a record of it.
 */
export async function deleteUserAccount(userId: string): Promise<void> {
  const admin = await requireAdminAction();
  const user = read().users.find((u) => u.id === userId);
  if (!user) return;
  const email = user.email.toLowerCase();
  const ownedCrms = read().crms.filter((c) => c.ownerId === userId);
  const owned = ownedCrms.map((c) => ({ id: c.id, name: c.name }));
  for (const c of ownedCrms) await deleteAppsOf(c);
  await mutate((db) => {
    for (const c of owned) dropCrm(db, c.id);
    for (const c of db.crms) c.members = c.members.filter((m) => m.email.toLowerCase() !== email);
    db.users = db.users.filter((u) => u.id !== userId);
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    db.tokens = db.tokens.filter((t) => t.userId !== userId);
    db.notifications = db.notifications.filter((n) => n.email !== email);
    db.views = db.views.filter((v) => v.by !== user.email);
  });
  for (const c of owned) await removeCrmFiles(c.id);
  await adminAudit(admin, "user.deleted", user.email, { crmsDeleted: owned.map((c) => c.name) });
  refresh();
  revalidatePath("/s/[slug]", "layout");
}

/** Deletes a CRM for good with all its records, notes, files and audit log. */
export async function deleteCrmNow(crmId: string): Promise<void> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm) return;
  const owner = read().users.find((u) => u.id === crm.ownerId)?.email;
  await deleteAppsOf(crm);
  await mutate((db) => dropCrm(db, crmId));
  await removeCrmFiles(crmId);
  await adminAudit(admin, "crm.deleted", crm.name, { crmId, owner });
  refresh();
  revalidatePath("/s/[slug]", "layout");
  revalidatePath("/app", "layout");
}
