"use server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireCrmOwner } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { now } from "@/lib/db";
import { teamEmails, updateCrm } from "@/lib/crm";
import { formFields } from "@/lib/forms";
import type { WebForm } from "@/lib/types";

type S = { error?: string; ok?: string } | undefined;
const MAX_FORMS = 20;
const page = (crmId: string) => revalidatePath(`/app/crm/${crmId}/forms`);

export async function createForm(_: S, fd: FormData): Promise<S> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const mod = crm.schema.modules.find((m) => m.key === get("module"));
  if (!mod) return { error: "Pick a module." };
  if ((crm.forms?.length ?? 0) >= MAX_FORMS) return { error: `A CRM can have up to ${MAX_FORMS} forms.` };
  const allowed = new Set(formFields(mod).map((f) => f.key));
  const fields = fd.getAll("fields").map(String).filter((k) => allowed.has(k));
  if (!fields.length) return { error: "Pick at least one field to ask for." };
  const missing = mod.fields.filter((f) => f.required && !fields.includes(f.key) && allowed.has(f.key));
  if (missing.length) return { error: `${missing.map((f) => f.label).join(", ")} ${missing.length === 1 ? "is" : "are"} required in ${mod.name}, so the form must ask for ${missing.length === 1 ? "it" : "them"}.` };
  const owner = get("owner").toLowerCase();
  if (!teamEmails(crm).includes(owner)) return { error: "Pick who gets the new entries." };
  const form: WebForm = {
    id: crypto.randomBytes(12).toString("base64url"),
    module: mod.key,
    title: get("title").slice(0, 80) || `Contact ${crm.name}`,
    intro: get("intro").slice(0, 400) || undefined,
    fields,
    submitLabel: get("submitLabel").slice(0, 40) || "Send",
    successMessage: get("successMessage").slice(0, 300) || "Thanks! We'll be in touch soon.",
    owner,
    enabled: true,
    createdAt: now(),
    createdBy: user.email,
  };
  await updateCrm(crm.id, (c) => void (c.forms ??= []).push(form));
  await audit(crm.id, user.email, "form.created", form.id, { title: form.title, module: mod.key });
  page(crm.id);
  return { ok: "Form created" };
}

export async function toggleForm(crmId: string, formId: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  let on: boolean | undefined;
  await updateCrm(crm.id, (c) => { const f = c.forms?.find((x) => x.id === formId); if (f) on = f.enabled = !f.enabled; });
  if (on !== undefined) await audit(crm.id, user.email, on ? "form.enabled" : "form.paused", formId);
  page(crm.id);
}

export async function deleteForm(crmId: string, formId: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  await updateCrm(crm.id, (c) => void (c.forms = (c.forms ?? []).filter((x) => x.id !== formId)));
  await audit(crm.id, user.email, "form.deleted", formId);
  page(crm.id);
}
