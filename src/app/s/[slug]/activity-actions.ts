"use server";
import fs from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { id, mutate, now, read } from "@/lib/db";
import { crmLocale, listRecords, moduleOf, recordTitle, teamEmails } from "@/lib/crm";
import { formatDay } from "@/lib/format";
import { notify } from "@/lib/notify";
import { mailEnabled, sendMail } from "@/lib/mail";
import { decryptField } from "@/lib/crypto";
import { plan } from "@/lib/plans";
import { filePath } from "@/lib/records";
import { canEdit, runtimeAccess } from "@/lib/runtime";
import type { Activity } from "@/lib/types";

type S = { error?: string; ok?: string } | undefined;

const MAX_FILE = 10 * 1024 * 1024;

/** A team member on an existing record. `edit` requires a role that can change records. */
async function onRecord(slug: string, moduleKey: string, rid: string, edit = true) {
  const a = await runtimeAccess(slug);
  if (!a.ok) throw new Error("Not allowed");
  if (edit && !canEdit(a.role)) throw new Error("Your role is read-only");
  const mod = moduleOf(a.crm, moduleKey);
  const rec = mod && listRecords(a.crm.id, mod.key).find((r) => r.id === rid);
  if (!mod || !rec) throw new Error("This record no longer exists");
  return { ...a, mod, rec };
}

const refresh = () => revalidatePath("/s/[slug]", "layout");

// ---- Email ---------------------------------------------------------------------------------

const EMAILS_PER_HOUR = 50;

/** Sends an email to the record's contact through the platform's mail service and logs it on the record. */
export async function sendRecordEmail(slug: string, moduleKey: string, rid: string, _: S, fd: FormData): Promise<S> {
  const { crm, user, mod, rec } = await onRecord(slug, moduleKey, rid);
  const emailFields = mod.fields.filter((f) => f.type === "email");
  const choices = emailFields.map((f) => decryptField(crm.id, rec.data[f.key]).trim().toLowerCase()).filter(Boolean);
  const to = String(fd.get("to") || "").trim().toLowerCase();
  const subject = String(fd.get("subject") || "").trim();
  const body = String(fd.get("body") || "").trim();
  if (!choices.includes(to)) return { error: "Send to an email address saved on this record." };
  if (!subject) return { error: "Add a subject." };
  if (!body) return { error: "Write the email first." };
  if (subject.length > 200 || body.length > 20_000) return { error: "That email is too long." };
  if (!mailEnabled()) return { error: "Email isn't set up on this BeyonCRM server yet. Ask the platform admin to add a Resend key." };
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const recent = (read().activities[crm.id] ?? []).filter((a) => a.kind === "email" && a.by === user.email && a.at >= hourAgo).length;
  if (recent >= EMAILS_PER_HOUR) return { error: `You can send up to ${EMAILS_PER_HOUR} emails an hour from the CRM.` };
  const r = await sendMail({ to, subject, text: body, replyTo: user.email, fromName: `${user.name} via ${crm.name}` });
  if (!r.sent) return { error: r.error ? `The email wasn't sent: ${r.error}` : "The email wasn't sent. Try again." };
  const log: Activity = { id: id("act_"), module: mod.key, recordId: rid, kind: "email", to, subject, body: body.slice(0, 20_000), by: user.email, at: now() };
  await mutate((db) => void (db.activities[crm.id] ??= []).push(log));
  await audit(crm.id, user.email, "email.sent", `${mod.key}/${rid}`, { to });
  refresh();
  return { ok: `Sent to ${to}. Replies go to ${user.email}.` };
}

// ---- Notes and tasks ---------------------------------------------------------------------

export async function addNote(slug: string, moduleKey: string, rid: string, _: S, fd: FormData): Promise<S> {
  const { crm, user, mod } = await onRecord(slug, moduleKey, rid);
  const body = String(fd.get("body") || "").trim();
  if (!body) return { error: "Write something first." };
  if (body.length > 5000) return { error: "Notes can be up to 5,000 characters." };
  const note: Activity = { id: id("act_"), module: mod.key, recordId: rid, kind: "note", body, by: user.email, at: now() };
  await mutate((db) => void (db.activities[crm.id] ??= []).push(note));
  if (crm.security.auditLog) await audit(crm.id, user.email, "note.added", `${mod.key}/${rid}`);
  refresh();
  return { ok: "Note added" };
}

export async function addTask(slug: string, moduleKey: string, rid: string, _: S, fd: FormData): Promise<S> {
  const { crm, user, mod, rec } = await onRecord(slug, moduleKey, rid);
  const body = String(fd.get("body") || "").trim();
  const due = String(fd.get("due") || "");
  const assignee = String(fd.get("assignee") || "").toLowerCase();
  if (!body) return { error: "Describe the task." };
  if (body.length > 500) return { error: "Keep the task under 500 characters." };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "Pick a valid due date." };
  if (assignee && !teamEmails(crm).includes(assignee)) return { error: "Assign it to someone on this CRM's team." };
  const task: Activity = { id: id("act_"), module: mod.key, recordId: rid, kind: "task", body, due: due || undefined, assignee: assignee || undefined, done: false, by: user.email, at: now() };
  await mutate((db) => void (db.activities[crm.id] ??= []).push(task));
  if (crm.security.auditLog) await audit(crm.id, user.email, "task.added", `${mod.key}/${rid}`, { assignee: assignee || undefined, due: due || undefined });
  if (assignee && assignee !== user.email.toLowerCase()) {
    const title = recordTitle(crm, mod, rec);
    // The in-app notification always goes; the email only if they haven't turned it off in Settings.
    const wantsEmail = read().users.find((u) => u.email === assignee)?.prefs?.emailOnTask !== false;
    await notify(crm, assignee, `${user.name} assigned you a task on ${title}: ${body}`, `/m/${mod.key}/${rid}`, wantsEmail ? {
      subject: `New task: ${body.slice(0, 80)}`,
      body: `${user.name} assigned you a task in ${crm.name}.\n\n${body}\n${due ? `Due ${formatDay(due, crmLocale(crm).dateFormat)}. ` : ""}On ${mod.singular.toLowerCase()} "${title}".`,
    } : undefined);
  }
  refresh();
  return { ok: assignee && assignee !== user.email.toLowerCase() ? `Task added and ${assignee} was notified` : "Task added" };
}

export async function toggleTask(slug: string, moduleKey: string, rid: string, taskId: string): Promise<void> {
  const { crm, user, mod } = await onRecord(slug, moduleKey, rid);
  let done: boolean | undefined;
  await mutate((db) => {
    const t = db.activities[crm.id]?.find((x) => x.id === taskId && x.recordId === rid && x.kind === "task");
    if (!t) return;
    t.done = !t.done;
    t.doneAt = t.done ? now() : undefined;
    done = t.done;
  });
  if (done !== undefined && crm.security.auditLog) await audit(crm.id, user.email, done ? "task.completed" : "task.reopened", `${mod.key}/${rid}`);
  refresh();
}

/** Authors can delete their own notes and tasks; owners and admins can delete any. */
export async function deleteActivity(slug: string, moduleKey: string, rid: string, activityId: string): Promise<void> {
  const { crm, user, mod, role } = await onRecord(slug, moduleKey, rid);
  const admin = role === "owner" || role === "admin";
  let kind: string | undefined;
  await mutate((db) => {
    const list = db.activities[crm.id] ?? [];
    const t = list.find((x) => x.id === activityId && x.recordId === rid);
    if (!t || (t.by !== user.email && !admin)) return;
    kind = t.kind;
    db.activities[crm.id] = list.filter((x) => x !== t);
  });
  if (kind && crm.security.auditLog) await audit(crm.id, user.email, `${kind}.deleted`, `${mod.key}/${rid}`);
  refresh();
}

// ---- Attachments ---------------------------------------------------------------------------

export async function uploadFile(slug: string, moduleKey: string, rid: string, _: S, fd: FormData): Promise<S> {
  const { crm, user, mod } = await onRecord(slug, moduleKey, rid);
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to attach." };
  if (file.size > MAX_FILE) return { error: "Files can be up to 10 MB." };
  const used = read().files.filter((f) => f.crmId === crm.id).reduce((a, f) => a + f.size, 0);
  const limitMb = plan(crm.plan).limits.storageMb;
  if (used + file.size > limitMb * 1024 * 1024) return { error: `Storage is full (${limitMb.toLocaleString()} MB on the ${plan(crm.plan).name} plan). Delete files or upgrade.` };
  const fid = id("fil_");
  const dest = filePath(crm.id, fid);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, Buffer.from(await file.arrayBuffer()), { mode: 0o600 });
  // Keep a readable, harmless name: no paths or control characters.
  const name = path.basename(file.name).replace(/[\u0000-\u001f\u007f"\\/]/g, "_").slice(0, 160) || "file";
  await mutate((db) => void db.files.push({ id: fid, crmId: crm.id, module: mod.key, recordId: rid, name, type: file.type.slice(0, 100) || "application/octet-stream", size: file.size, by: user.email, at: now() }));
  if (crm.security.auditLog) await audit(crm.id, user.email, "file.uploaded", `${mod.key}/${rid}`, { name, size: file.size });
  refresh();
  return { ok: `Attached ${name}` };
}

export async function deleteFile(slug: string, moduleKey: string, rid: string, fileId: string): Promise<void> {
  const { crm, user, mod, role } = await onRecord(slug, moduleKey, rid);
  const admin = role === "owner" || role === "admin";
  const gone = await mutate((db) => {
    const f = db.files.find((x) => x.id === fileId && x.crmId === crm.id && x.recordId === rid);
    if (!f || (f.by !== user.email && !admin)) return null;
    db.files = db.files.filter((x) => x !== f);
    return f;
  });
  if (!gone) return;
  await fs.rm(filePath(crm.id, gone.id), { force: true });
  if (crm.security.auditLog) await audit(crm.id, user.email, "file.deleted", `${mod.key}/${rid}`, { name: gone.name });
  refresh();
}

// ---- Notifications ------------------------------------------------------------------------

export async function markAllRead(slug: string): Promise<void> {
  const a = await runtimeAccess(slug);
  if (!a.ok) return;
  const me = a.user.email.toLowerCase();
  await mutate((db) => { for (const n of db.notifications) if (n.crmId === a.crm.id && n.email === me) n.read = true; });
  refresh();
}
