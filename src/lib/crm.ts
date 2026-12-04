import "server-only";
import dns from "node:dns/promises";
import { id, mutate, now, read } from "./db";
import { decryptField, encryptField, isEncrypted, mask, randomToken } from "./crypto";
import { ENCRYPTABLE, slugify } from "./templates";
import { DEFAULT_LOCALE, formatDay, formatMoney, type Locale } from "./format";
import { RATING_MAX, splitMulti } from "./records-core";
import type { Crm, CrmRecord, CrmSchema, Field, Module, SecuritySettings, User } from "./types";

export const PLATFORM_DOMAIN = process.env.BEYONCRM_ROOT_DOMAIN || "beyoncrm.app";
export const CNAME_TARGET = process.env.BEYONCRM_CNAME_TARGET || `cname.${PLATFORM_DOMAIN}`;

export const defaultSecurity = (): SecuritySettings => ({
  requireMfa: false,
  ipAllowlist: [],
  sessionTimeoutMin: 720,
  maskSensitive: true,
  auditLog: true,
  dataRegion: serverRegion() ?? "eu",
  retentionDays: 0,
  consentTracking: false,
});


/**
 * Repair settings that point at things that no longer exist, so a saved schema always renders:
 * encryption only on string types, relations only to existing modules, pipeline only on a select
 * field with options, value only on a number/currency field.
 */
export function sanitizeSchema(schema: CrmSchema): CrmSchema {
  const out = structuredClone(schema);
  const moduleKeys = new Set(out.modules.map((m) => m.key));
  for (const mod of out.modules) {
    for (const f of mod.fields) {
      if (f.sensitive && !ENCRYPTABLE.has(f.type)) f.sensitive = false;
      if (f.type === "relation" && (!f.relation || !moduleKeys.has(f.relation))) { f.type = "text"; delete f.relation; }
      if (f.type !== "relation") delete f.relation;
      if (f.type === "select" || f.type === "multiselect") f.options = (f.options ?? []).map((o) => o.trim()).filter((o, i, a) => o && a.indexOf(o) === i);
      else delete f.options;
      if (f.visibleTo !== "editors" && f.visibleTo !== "admins") delete f.visibleTo;
    }
    // The first field is the record's title, shown everywhere, so it can't be restricted.
    if (mod.fields[0]) delete mod.fields[0].visibleTo;
    const pipe = mod.fields.find((f) => f.key === mod.pipelineField);
    if (!pipe || pipe.type !== "select" || !pipe.options?.length || pipe.sensitive) delete mod.pipelineField;
    const val = mod.fields.find((f) => f.key === mod.valueField);
    if (!val || (val.type !== "number" && val.type !== "currency")) delete mod.valueField;
  }
  return out;
}

/** Owners and admins manage a CRM in /app; editors and viewers only use the hosted CRM. */
export function crmHref(crm: Crm, user: User): string {
  const e = user.email.toLowerCase();
  const m = crm.members.find((x) => x.email.toLowerCase() === e);
  return crm.ownerId === user.id || m?.role === "admin" ? `/app/crm/${crm.id}` : `/s/${crm.slug}`;
}

export function crmsFor(user: User): Crm[] {
  const e = user.email.toLowerCase();
  return read().crms.filter((c) => c.ownerId === user.id || c.members.some((m) => m.email.toLowerCase() === e));
}

export const getCrm = (crmId: string) => read().crms.find((c) => c.id === crmId);

/** Everyone who can open this CRM, lower-case: the owner plus invited members. */
export function teamEmails(crm: Crm): string[] {
  const owner = read().users.find((u) => u.id === crm.ownerId)?.email;
  return [...new Set([owner, ...crm.members.map((m) => m.email)].filter(Boolean).map((e) => e!.toLowerCase()))];
}

/** The team with display names, for pickers. */
export function teamMembers(crm: Crm): { email: string; name: string }[] {
  const users = read().users;
  return teamEmails(crm).map((email) => ({ email, name: users.find((u) => u.email.toLowerCase() === email)?.name || email }));
}

export function crmBySlug(slug: string) {
  return read().crms.find((c) => c.slug === slug);
}

export function crmByHost(host: string) {
  const h = host.toLowerCase().split(":")[0];
  const suffix = `.${PLATFORM_DOMAIN}`;
  if (h.endsWith(suffix)) return crmBySlug(h.slice(0, -suffix.length));
  return read().crms.find((c) => c.domains.some((d) => d.host === h && d.status === "verified"));
}

export function uniqueSlug(name: string): string {
  const base = slugify(name);
  const taken = new Set(read().crms.map((c) => c.slug));
  const reserved = new Set(["www", "app", "api", "admin", "cname", "mail", "docs", "status", "billing"]);
  let s = base;
  let i = 2;
  while (taken.has(s) || reserved.has(s)) s = `${base}-${i++}`;
  return s;
}

export async function createCrm(owner: User, input: { name: string; description: string; color: string; template: string; schema: CrmSchema }) {
  const crm: Crm = {
    id: id("crm_"),
    ownerId: owner.id,
    name: input.name.slice(0, 60),
    slug: uniqueSlug(input.name),
    description: input.description.slice(0, 280),
    color: input.color,
    template: input.template,
    plan: "free",
    status: "draft",
    schema: sanitizeSchema(input.schema),
    versions: [],
    domains: [],
    members: [],
    security: defaultSecurity(),
    createdAt: now(),
    updatedAt: now(),
  };
  await mutate((db) => {
    db.crms.push(crm);
    db.records[crm.id] = {};
  });
  return crm;
}

export async function updateCrm(crmId: string, fn: (c: Crm) => void) {
  return mutate((db) => {
    const c = db.crms.find((x) => x.id === crmId);
    if (!c) throw new Error("CRM not found");
    fn(c);
    c.updatedAt = now();
    return c;
  });
}

// ---- Records --------------------------------------------------------------------

export function liveSchema(crm: Crm): CrmSchema {
  return crm.published ?? crm.schema;
}

export function moduleOf(crm: Crm, key: string, draft = false): Module | undefined {
  return (draft ? crm.schema : liveSchema(crm)).modules.find((m) => m.key === key);
}

export function listRecords(crmId: string, moduleKey: string): CrmRecord[] {
  return read().records[crmId]?.[moduleKey] ?? [];
}

export function countRecords(crmId: string): number {
  return Object.values(read().records[crmId] ?? {}).reduce((a, r) => a + r.length, 0);
}

// ---- Field-level access ---------------------------------------------------------

export type Role = "owner" | "admin" | "editor" | "viewer";

/** Owners and admins see every field; "editors" fields hide from viewers; "admins" fields hide from editors too. */
export function canSee(f: Field, role: Role): boolean {
  if (role === "owner" || role === "admin") return true;
  if (f.visibleTo === "admins") return false;
  if (f.visibleTo === "editors") return role === "editor";
  return true;
}

export const visibleFields = (mod: Module, role: Role) => mod.fields.filter((f) => canSee(f, role));

/**
 * Validate and coerce form input against the given fields (default: all of the module's fields);
 * encrypt sensitive values. Callers pass only the fields the user may see, so hidden fields are
 * neither required nor overwritten.
 */
export function coerce(crm: Crm, mod: Module, input: Record<string, string>, fields: Field[] = mod.fields): { data: Record<string, unknown>; errors: Record<string, string> } {
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const fl of fields) {
    const raw = (input[fl.key] ?? "").toString().trim();
    if (fl.type === "checkbox") {
      data[fl.key] = raw === "on" || raw === "true";
      continue;
    }
    if (fl.type === "multiselect") {
      const { values, bad } = splitMulti(raw, fl.options);
      if (bad.length) errors[fl.key] = `“${bad[0]}” isn't one of the ${fl.label} options`;
      else if (!values.length && fl.required) errors[fl.key] = `${fl.label} is required`;
      if (values.length) data[fl.key] = values;
      continue;
    }
    if (!raw) {
      if (fl.required) errors[fl.key] = `${fl.label} is required`;
      continue;
    }
    let v: unknown = raw.slice(0, fl.type === "longtext" ? 10_000 : 500);
    if (fl.type === "number" || fl.type === "currency") {
      const n = Number(raw.replace(/[, ]/g, ""));
      if (!Number.isFinite(n)) errors[fl.key] = `${fl.label} must be a number`;
      v = n;
    } else if (fl.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) errors[fl.key] = "Enter a valid email";
    else if (fl.type === "url" && !/^https?:\/\//i.test(raw)) v = `https://${raw}`;
    else if (fl.type === "select" && fl.options && !fl.options.includes(raw)) errors[fl.key] = `Pick one of the ${fl.label} options`;
    else if (fl.type === "rating") {
      const n = Math.round(Number(raw));
      if (!(n >= 1 && n <= RATING_MAX)) errors[fl.key] = `${fl.label} must be 1 to ${RATING_MAX}`;
      v = n;
    } else if (fl.type === "user") {
      v = raw.toLowerCase();
      if (!teamEmails(crm).includes(v as string)) errors[fl.key] = `${fl.label} must be someone on this CRM's team`;
    }
    if (fl.sensitive && ENCRYPTABLE.has(fl.type) && typeof v === "string") v = encryptField(crm.id, v);
    data[fl.key] = v;
  }
  return { data, errors };
}

export function display(crm: Crm, mod: Module, rec: CrmRecord, key: string, opts: { reveal?: boolean } = {}): string {
  const fl = mod.fields.find((x) => x.key === key);
  const v = rec.data[key];
  if (v == null || v === "") return "";
  const loc = crmLocale(crm);
  if (isEncrypted(v)) {
    const plain = decryptField(crm.id, v);
    if (!(opts.reveal || !crm.security.maskSensitive)) return mask(plain);
    return fl?.type === "date" && /^\d{4}-\d{2}-\d{2}/.test(plain) ? formatDay(plain, loc.dateFormat) : plain;
  }
  if (fl?.type === "currency" && typeof v === "number") return formatMoney(v, loc.currency);
  if (fl?.type === "checkbox") return v ? "Yes" : "No";
  if (fl?.type === "multiselect") return Array.isArray(v) ? v.join(", ") : String(v);
  if (fl?.type === "rating" && typeof v === "number") return "★".repeat(v) + "☆".repeat(Math.max(0, RATING_MAX - v));
  if (fl?.type === "user" && typeof v === "string") return read().users.find((u) => u.email.toLowerCase() === v)?.name || v;
  if (fl?.type === "date" && typeof v === "string") return formatDay(v, loc.dateFormat);
  if (fl?.type === "relation" && fl.relation) {
    const target = recordById(listRecords(crm.id, fl.relation), String(v));
    const tm = moduleOf(crm, fl.relation);
    return target && tm ? recordTitle(crm, tm, target) : "";
  }
  return String(v);
}

/**
 * Id lookup for link-to-record cells. A table with N rows used to scan the linked module N times;
 * this builds one index per list and rebuilds it when records are added or removed.
 */
const byId = new WeakMap<CrmRecord[], { size: number; map: Map<string, CrmRecord> }>();
function recordById(list: CrmRecord[], rid: string): CrmRecord | undefined {
  let idx = byId.get(list);
  if (!idx || idx.size !== list.length) {
    idx = { size: list.length, map: new Map(list.map((r) => [r.id, r])) };
    byId.set(list, idx);
  }
  return idx.map.get(rid);
}

/** An amount in the CRM's currency. */
export function money(crm: Crm, n: number) {
  return formatMoney(n, crmLocale(crm).currency);
}

/** The CRM's currency, date format and time zone (what its whole team sees). */
export function crmLocale(crm: Crm): Locale {
  return { ...DEFAULT_LOCALE, ...crm.locale };
}

/** How the dashboard shows dates for this person: their own choice, else UTC and "31 Dec 2026". */
export function userLocale(user: User): Pick<Locale, "dateFormat" | "timeZone"> {
  return { dateFormat: user.prefs?.dateFormat ?? DEFAULT_LOCALE.dateFormat, timeZone: user.prefs?.timeZone ?? DEFAULT_LOCALE.timeZone };
}

export function recordTitle(crm: Crm, mod: Module, rec: CrmRecord) {
  return display(crm, mod, rec, mod.fields[0]?.key) || "Untitled";
}

// ---- Domains --------------------------------------------------------------------

export function normaliseHost(input: string): string | null {
  const h = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");
  if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h)) return null;
  if (h === PLATFORM_DOMAIN || h.endsWith(`.${PLATFORM_DOMAIN}`)) return null;
  return h;
}

export const newDomainToken = () => `bcrm-${randomToken(16)}`;

export async function checkDomain(host: string, token: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const txt = await dns.resolveTxt(`_beyoncrm.${host}`).catch(() => [] as string[][]);
    if (!txt.flat().includes(token)) return { ok: false, error: `TXT record _beyoncrm.${host} not found yet` };
    const cname = await dns.resolveCname(host).catch(() => [] as string[]);
    if (!cname.map((c) => c.replace(/\.$/, "")).includes(CNAME_TARGET)) {
      const a = await dns.resolve4(host).catch(() => [] as string[]);
      const target = await dns.resolve4(CNAME_TARGET).catch(() => [] as string[]);
      if (!a.length || !a.some((ip) => target.includes(ip))) return { ok: false, error: `${host} does not point to ${CNAME_TARGET} yet` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

// ---- IP allowlist ---------------------------------------------------------------

function ipToInt(ip: string) {
  return ip.split(".").reduce((a, o) => (a << 8) + (Number(o) & 255), 0) >>> 0;
}

export function ipAllowed(list: string[], ip: string): boolean {
  if (!list.length) return true;
  const v4 = ip.replace(/^::ffff:/, "");
  return list.some((entry) => {
    const [base, bits] = entry.trim().split("/");
    if (!bits) return base === v4 || base === ip;
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return false;
    const n = Number(bits);
    const maskBits = n === 0 ? 0 : (~0 << (32 - n)) >>> 0;
    return (ipToInt(v4) & maskBits) === (ipToInt(base) & maskBits);
  });
}

/** Consent tracking applies to modules that hold people, i.e. have an email field. */
export const tracksConsent = (crm: Crm, mod: Module) => crm.security.consentTracking && mod.fields.some((f) => f.type === "email");

export const CONSENT_SOURCES = ["Web form", "Email", "Phone call", "In person", "Imported", "Other"];

export const REGIONS: Record<SecuritySettings["dataRegion"], string> = { eu: "European Union", us: "United States", in: "India" };

/** Where this BeyonCRM server keeps data, from BEYONCRM_REGION (eu, us or in). Undefined when not set. */
export function serverRegion(): SecuritySettings["dataRegion"] | undefined {
  const r = process.env.BEYONCRM_REGION?.toLowerCase();
  return r === "eu" || r === "us" || r === "in" ? r : undefined;
}
