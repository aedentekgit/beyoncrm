import "server-only";
import { read } from "./db";
import { liveSchema } from "./crm";
import type { Crm, Field, Module, WebForm } from "./types";

/** Field types a public form can ask for (no links to records or teammates: those would expose CRM data). */
export const FORM_FIELD_TYPES = new Set(["text", "longtext", "email", "phone", "number", "currency", "date", "select", "multiselect", "checkbox", "url", "rating"]);
export const formFields = (mod: Module) => mod.fields.filter((f) => FORM_FIELD_TYPES.has(f.type));

export function findForm(formId: string): { crm: Crm; form: WebForm; mod: Module; fields: Field[] } | undefined {
  for (const crm of read().crms) {
    const form = crm.forms?.find((f) => f.id === formId);
    if (!form) continue;
    const mod = liveSchema(crm).modules.find((m) => m.key === form.module);
    if (!mod) return undefined;
    const fields = form.fields.map((k) => mod.fields.find((f) => f.key === k)).filter((f): f is Field => !!f && FORM_FIELD_TYPES.has(f.type));
    return { crm, form, mod, fields };
  }
  return undefined;
}

/** A form accepts entries only while it's on and its CRM is live and not suspended. */
export const formOpen = (crm: Crm, form: WebForm) => form.enabled && crm.status === "live" && !crm.suspended;
