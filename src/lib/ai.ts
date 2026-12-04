import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { CrmSchema } from "./types";
import { config } from "./config";
import { f, guessTemplate, keyify, m } from "./templates";

const FieldZ = z.object({
  label: z.string().min(1).max(60),
  type: z.enum(["text", "longtext", "email", "phone", "number", "currency", "date", "select", "checkbox", "url", "relation"]),
  required: z.boolean().optional(),
  sensitive: z.boolean().optional(),
  options: z.array(z.string().max(40)).max(12).optional(),
  relation: z.string().optional(),
});

const ModuleZ = z.object({
  name: z.string().min(1).max(40),
  singular: z.string().min(1).max(40),
  icon: z.string().optional(),
  fields: z.array(FieldZ).min(1).max(25),
  pipelineField: z.string().optional(),
  valueField: z.string().optional(),
});

const OutZ = z.object({ name: z.string().max(60), modules: z.array(ModuleZ).min(1).max(8) });

const SYSTEM = `You design CRM data models for BeyonCRM, a no-code CRM builder.
Return ONLY a JSON object, no prose, shaped:
{"name": string, "modules": [{"name": plural, "singular": string, "icon": one of Users|UserPlus|Building2|Handshake|Home|Briefcase|FolderKanban|Receipt|LifeBuoy|GraduationCap|TrendingUp|Package|Calendar|Phone|Mail|Star|ShoppingCart|Truck|Heart,
 "fields": [{"label", "type": text|longtext|email|phone|number|currency|date|select|checkbox|url|relation, "required"?, "sensitive"?, "options"? (for select), "relation"? (plural name of another module)}],
 "pipelineField"?: label of a select field used as kanban stages, "valueField"?: label of a currency field}]}
Rules: 1-6 modules, 3-10 fields each, first field is the record title and required. Mark personal identifiers (phone, national ID, tax ID, bank details, date of birth) sensitive. Use the user's language and industry terms.`;

export interface Generated {
  name: string;
  schema: CrmSchema;
  source: "claude" | "template";
  templateId?: string;
  /** Modules the AI wanted beyond what the Free plan holds; mentioned in the chat as an upgrade. */
  dropped?: string[];
}

/** Which AI the builder uses: Gemini when its key is saved, otherwise Claude, otherwise none (templates). */
export function aiProvider(): "gemini" | "anthropic" | null {
  if (config("GEMINI_API_KEY")) return "gemini";
  if (config("ANTHROPIC_API_KEY")) return "anthropic";
  return null;
}

export function aiAvailable() {
  return aiProvider() !== null;
}

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export async function generateSchema(prompt: string): Promise<Generated> {
  if (!aiAvailable()) {
    const t = guessTemplate(prompt);
    return { name: t.name, schema: t.build(), source: "template", templateId: t.id };
  }
  const text = await ask(SYSTEM, prompt.slice(0, 4000), "low", "Try describing your business differently.");
  const out = OutZ.parse(parseJson(text));
  return { name: out.name, schema: toSchema(out), source: "claude", dropped: out.modules.slice(MAX_MODULES).map((x) => x.name) };
}

// ---- Clarifying questions before the first build ------------------------------------

export interface BuildQuestion { q: string; options: string[] }

/** Used when the AI isn't connected, or doesn't answer: questions that fit any business. */
export const DEFAULT_QUESTIONS: BuildQuestion[] = [
  { q: "Who will use the CRM?", options: ["Just me", "My sales team (everyone shares the same contacts and deals)", "Several teams with different roles"] },
  { q: "What matters most to track?", options: ["Leads and my sales pipeline", "Customers, orders and invoices", "Support requests and follow-ups"] },
  { q: "How do new customers usually find you?", options: ["Website and social media", "Phone calls and walk-ins", "Referrals and partners"] },
];

const QZ = z.object({ questions: z.array(z.object({ q: z.string().min(3).max(120), options: z.array(z.string().min(1).max(90)).min(2).max(3) })).min(1).max(3) });

const Q_SYSTEM = `You help a small business owner describe the CRM they need before it is built.
Given their description, write up to 3 short multiple-choice questions whose answers would change the CRM's modules or fields (who uses it, what they sell, their sales stages, what they track). Skip anything the description already answers.
Return ONLY JSON: {"questions": [{"q": "question ending with ?", "options": ["2 or 3 short answers"]}]}. Use the user's language and industry words.`;

/**
 * Up to 3 quick questions tailored to the description. When the AI is off or fails, the general
 * questions plus the reason, so the builder can say why they aren't tailored.
 */
export async function buildQuestions(prompt: string): Promise<{ questions: BuildQuestion[]; error?: string }> {
  if (!aiAvailable()) return { questions: DEFAULT_QUESTIONS };
  try {
    return { questions: QZ.parse(parseJson(await ask(Q_SYSTEM, prompt.slice(0, 4000), "low", ""))).questions };
  } catch (e) {
    return { questions: DEFAULT_QUESTIONS, error: e instanceof z.ZodError ? undefined : (e as Error).message };
  }
}

/**
 * One Claude call that returns the reply text. Uses server-side refusal fallbacks
 * ("default" routes a declined request to a suitable model inside the same call).
 */
async function ask(system: string, user: string, effort: "low" | "medium", onRefusal: string): Promise<string> {
  if (aiProvider() === "gemini") return askGemini(system, user, onRefusal);
  // Key from Admin › Integrations or ANTHROPIC_API_KEY (environment wins).
  const client = new Anthropic({ apiKey: config("ANTHROPIC_API_KEY") });
  let res;
  try {
    res = await client.beta.messages.create({
      model: config("BEYONCRM_AI_MODEL") || "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort },
      system,
      messages: [{ role: "user", content: user }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error("Anthropic rejected the Claude key saved on this server. An admin needs to paste a valid key in Admin › Integrations.");
    if (e instanceof Anthropic.RateLimitError) throw new Error("The AI is busy right now. Try again in a minute.");
    if (e instanceof Anthropic.APIError && /credit balance/i.test(e.message)) throw new Error("The AI builder is paused: the AI account has no credit left. An admin needs to add funds in the Anthropic Console.");
    if (e instanceof Anthropic.APIError) throw new Error(`The AI service returned an error (${e.status ?? "network"}). Try again.`);
    throw e;
  }
  if (res.stop_reason === "refusal") throw new Error(`The AI declined this request. ${onRefusal}`);
  if (res.stop_reason === "max_tokens") throw new Error("The AI's answer was too long. Ask for a smaller change.");
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

const GEMINI_ATTEMPTS = 3;
const GEMINI_BACKOFF_MS = [1500, 4000];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One Gemini call (Google AI Studio key) that returns the reply text. Every builder prompt asks for JSON. */
async function askGemini(system: string, user: string, onRefusal: string): Promise<string> {
  const model = (config("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL).replace(/^models\//, "");
  type Out = {
    error?: { code?: number; message?: string; status?: string; details?: { reason?: string }[] };
    promptFeedback?: { blockReason?: string };
    candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  // Google often answers 503 "model overloaded" (or 500/504) for a few seconds at busy times:
  // try up to 3 times with a short wait before giving up. Other errors fail straight away.
  let json: Out = {};
  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": config("GEMINI_API_KEY")! },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: 16000, temperature: 0.4 },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(90_000),
      });
    } catch (e) {
      console.warn(`[gemini] attempt ${attempt}: network error: ${(e as Error).message}`);
      if (attempt < GEMINI_ATTEMPTS) { await sleep(GEMINI_BACKOFF_MS[attempt - 1]); continue; }
      throw new Error("Couldn't reach the AI service. Try again in a moment.");
    }
    json = (await res.json().catch(() => ({}))) as Out;
    if (res.ok && !json.error) break;
    // The server log keeps Google's own reason; the customer sees a plain sentence.
    console.warn(`[gemini] attempt ${attempt}: ${res.status} ${json.error?.status ?? ""} ${(json.error?.message ?? "").slice(0, 300)}`);
    if (res.status >= 500 && attempt < GEMINI_ATTEMPTS) { await sleep(GEMINI_BACKOFF_MS[attempt - 1]); continue; }
    throw new Error(geminiError(res.status, json.error));
  }
  if (json.promptFeedback?.blockReason) throw new Error(`The AI declined this request. ${onRefusal}`);
  const c = json.candidates?.[0];
  if (c?.finishReason === "SAFETY" || c?.finishReason === "PROHIBITED_CONTENT") throw new Error(`The AI declined this request. ${onRefusal}`);
  if (c?.finishReason === "MAX_TOKENS") throw new Error("The AI's answer was too long. Ask for a smaller change.");
  const text = (c?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  if (!text.trim()) throw new Error("The AI didn't answer. Try again.");
  return text;
}

/** Customer-safe wording for Gemini's errors (the admin's Test connection gives the details). */
export function geminiError(status: number, e?: { message?: string; status?: string; details?: { reason?: string }[] }): string {
  const reason = e?.details?.find((d) => d.reason)?.reason ?? "";
  if (reason === "API_KEY_INVALID" || status === 401 || /api key not valid/i.test(e?.message ?? "")) return "Google rejected the Gemini key saved on this server. An admin needs to paste a valid key in Admin › Integrations.";
  if (status === 403) return "The Gemini key isn't allowed to use this model. An admin needs to check it in Admin › Integrations.";
  if (status === 404) return "The Gemini model set on this server doesn't exist. An admin needs to check the Model in Admin › Integrations.";
  if (status === 429) return "The AI is busy or its free quota is used up for now. Try again in a minute.";
  if (status === 503) return "Google's AI is overloaded right now. Try again in a minute.";
  if (status >= 500) return "The AI service had a temporary problem. Try again in a minute.";
  return `The AI service returned an error (${status}). Try again.`;
}

function parseJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("The AI didn't return a CRM design. Try again.");
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new Error("The AI returned something we couldn't read. Try again.");
  }
}

// ---- Edit an existing CRM by chat ---------------------------------------------------

const EditFieldZ = z.object({
  key: z.string().max(60).optional(),
  label: z.string().min(1).max(60),
  type: FieldZ.shape.type,
  required: z.boolean().optional(),
  sensitive: z.boolean().optional(),
  options: z.array(z.string().max(40)).max(30).optional(),
  relation: z.string().max(60).optional(),
  showInTable: z.boolean().optional(),
  visibleTo: z.enum(["everyone", "editors", "admins"]).optional(),
});
const EditOutZ = z.object({
  summary: z.string().max(600),
  modules: z.array(z.object({
    key: z.string().max(60).optional(),
    name: z.string().min(1).max(40),
    singular: z.string().min(1).max(40),
    icon: z.string().max(40).optional(),
    pipelineField: z.string().max(60).optional(),
    valueField: z.string().max(60).optional(),
    fields: z.array(EditFieldZ).min(1).max(80),
  })).min(1).max(50),
});

const EDIT_SYSTEM = `You edit the data model of a CRM built with BeyonCRM, a no-code CRM builder.
You get the current model as JSON and a change request in plain words. Return ONLY a JSON object, no prose:
{"summary": one or two plain sentences saying what you changed, "modules": [the COMPLETE updated list of modules]}
Each module: {"key", "name" (plural), "singular", "icon", "pipelineField"?, "valueField"?, "fields": [...]}.
Each field: {"key", "label", "type", "required"?, "sensitive"?, "options"? (select only), "relation"? (key of another module), "showInTable"?, "visibleTo"? ("everyone" | "editors" | "admins")}.
Types: text, longtext, email, phone, number, currency, date, select, checkbox, url, relation.
Icons: Users, UserPlus, Building2, Handshake, Home, Briefcase, FolderKanban, Receipt, LifeBuoy, GraduationCap, TrendingUp, Package, Calendar, Phone, Mail, Star, ShoppingCart, Truck, Heart.
Rules:
- Change only what the request asks for. Copy everything else exactly, including every existing "key".
- New modules and fields: leave out "key"; it is generated from the label.
- pipelineField is the key of a select field (its options are the kanban stages); valueField is the key of a number or currency field.
- The first field of a module is the record's title. Keep it first unless asked otherwise.
- Mark personal identifiers (national ID, tax ID, bank details, date of birth) sensitive when adding them.
- Never remove a module or field unless the request clearly asks to.
- If the request isn't about the CRM's data model, return the model unchanged and say so in "summary".`;

/**
 * Applies a plain-language change to a draft schema. Existing modules and fields keep their ids
 * and keys (so stored records still line up); new ones get fresh ones. The caller saves nothing:
 * the builder shows the result as unsaved changes to review.
 */
export async function editSchema(current: CrmSchema, instruction: string, maxModules: number): Promise<{ schema: CrmSchema; summary: string }> {
  if (!aiAvailable()) throw new Error("AI editing needs ANTHROPIC_API_KEY on the server.");
  const compact = current.modules.map((mod) => ({
    key: mod.key, name: mod.name, singular: mod.singular, icon: mod.icon, pipelineField: mod.pipelineField, valueField: mod.valueField,
    fields: mod.fields.map((fl) => ({ key: fl.key, label: fl.label, type: fl.type, required: fl.required, sensitive: fl.sensitive, options: fl.options, relation: fl.relation, showInTable: fl.showInTable, visibleTo: fl.visibleTo })),
  }));
  const user = `Current model (this CRM's plan allows up to ${maxModules} modules):\n${JSON.stringify({ modules: compact })}\n\nChange request:\n${instruction.slice(0, 2000)}`;
  const out = EditOutZ.parse(parseJson(await ask(EDIT_SYSTEM, user, "medium", "Try wording the change differently.")));

  const oldMods = new Map(current.modules.map((x) => [x.key, x]));
  const usedModuleKeys = new Set<string>();
  // First pass: settle module keys so relations can point at new modules by key or name.
  const modKeys = out.modules.map((mod, i) => {
    if (mod.key && oldMods.has(mod.key) && !usedModuleKeys.has(mod.key)) { usedModuleKeys.add(mod.key); return mod.key; }
    return uniqueKey(mod.name, `module${i + 1}`, usedModuleKeys);
  });
  const refToKey = new Map<string, string>();
  out.modules.forEach((mod, i) => {
    refToKey.set(modKeys[i].toLowerCase(), modKeys[i]);
    if (mod.key) refToKey.set(mod.key.toLowerCase(), modKeys[i]);
    refToKey.set(mod.name.toLowerCase(), modKeys[i]);
  });

  const modules = out.modules.map((mod, i) => {
    const old = oldMods.get(modKeys[i]);
    const oldFields = new Map((old?.fields ?? []).map((x) => [x.key, x]));
    const used = new Set<string>();
    const fields = mod.fields.map((fl, j) => {
      const prev = fl.key ? oldFields.get(fl.key) : undefined;
      const key = prev && !used.has(prev.key) ? (used.add(prev.key), prev.key) : uniqueKey(fl.label, `field${j + 1}`, used);
      const relation = fl.type === "relation" ? refToKey.get((fl.relation ?? "").toLowerCase()) : undefined;
      const built = f(key, fl.label, fl.type === "relation" && !relation ? "text" : fl.type, {
        required: fl.required || undefined,
        sensitive: fl.sensitive || undefined,
        options: fl.type === "select" ? (fl.options?.length ? fl.options : ["Option 1", "Option 2"]) : undefined,
        relation,
        showInTable: fl.showInTable ?? fl.type !== "longtext",
        visibleTo: fl.visibleTo === "everyone" ? undefined : fl.visibleTo,
      });
      return prev ? { ...built, id: prev.id } : built;
    });
    const keyOrLabel = (ref?: string) => fields.find((x) => x.key === ref) ?? fields.find((x) => x.label.toLowerCase() === (ref ?? "").toLowerCase());
    const pipe = keyOrLabel(mod.pipelineField);
    const val = keyOrLabel(mod.valueField);
    const built = m(modKeys[i], mod.name, mod.singular, mod.icon || old?.icon || "Package", fields, {
      pipelineField: pipe?.type === "select" ? pipe.key : undefined,
      valueField: val && (val.type === "currency" || val.type === "number") ? val.key : undefined,
    });
    return old ? { ...built, id: old.id } : built;
  });
  return { schema: { modules }, summary: out.summary };
}

// New CRMs start on the Free plan, so a draft must fit its module limit to be saveable.
const MAX_MODULES = 3;

/** keyify, with a numbered fallback for names that have no Latin letters, made unique. */
function uniqueKey(label: string, fallback: string, used: Set<string>) {
  const base = keyify(label);
  let key = base === "field" && !/field/i.test(label) ? fallback : base;
  for (let n = 2; used.has(key); n++) key = `${base === "field" ? fallback : base}${n}`;
  used.add(key);
  return key;
}

function toSchema(out: z.infer<typeof OutZ>): CrmSchema {
  const picked = out.modules.slice(0, MAX_MODULES);
  const usedModules = new Set<string>();
  const keyOf = new Map(picked.map((mod, i) => [mod.name.toLowerCase(), uniqueKey(mod.name, `module${i + 1}`, usedModules)]));
  const modules = picked.map((mod) => {
    const used = new Set<string>();
    const fields = mod.fields.map((fl, i) => {
      const key = uniqueKey(fl.label, `field${i + 1}`, used);
      return f(key, fl.label, fl.type === "relation" && !keyOf.has((fl.relation || "").toLowerCase()) ? "text" : fl.type, {
        required: i === 0 || fl.required,
        sensitive: fl.sensitive,
        options: fl.type === "select" ? (fl.options?.length ? fl.options : ["Option 1", "Option 2"]) : undefined,
        relation: fl.type === "relation" ? keyOf.get((fl.relation || "").toLowerCase()) : undefined,
        showInTable: fl.type !== "longtext",
      });
    });
    const byLabel = (label?: string) => fields.find((x) => x.label.toLowerCase() === (label || "").toLowerCase());
    const pipe = byLabel(mod.pipelineField);
    const val = byLabel(mod.valueField);
    return m(keyOf.get(mod.name.toLowerCase())!, mod.name, mod.singular, mod.icon || "Users", fields, {
      pipelineField: pipe?.type === "select" ? pipe.key : undefined,
      valueField: val && (val.type === "currency" || val.type === "number") ? val.key : undefined,
    });
  });
  return { modules };
}
