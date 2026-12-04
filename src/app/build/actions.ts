"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireCrmOwner, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { id, now } from "@/lib/db";
import { aiAvailable, buildQuestions, DEFAULT_QUESTIONS, editSchema, generateSchema, type BuildQuestion } from "@/lib/ai";
import { createCrm, sanitizeSchema, updateCrm } from "@/lib/crm";
import { plan } from "@/lib/plans";
import { template } from "@/lib/templates";
import { SchemaZ } from "@/lib/schema-check";
import type { ChatMessage, CrmSchema } from "@/lib/types";

const CHAT_KEEP = 80;

// Every AI call costs money: at most 40 per person per hour (in memory, per server).
const aiCalls = new Map<string, number[]>();
function aiBudgetLeft(userId: string): boolean {
  const recent = (aiCalls.get(userId) ?? []).filter((t) => t > Date.now() - 3_600_000);
  if (recent.length >= 40) return false;
  aiCalls.set(userId, [...recent, Date.now()]);
  return true;
}

const msg = (role: ChatMessage["role"], text: string, tone?: ChatMessage["tone"]): ChatMessage => ({ id: id("m_"), role, text, at: now(), ...(tone ? { tone } : {}) });
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** Quick questions to ask before the first build, tailored to the description when the AI is on. */
export async function getQuestions(prompt: string): Promise<{ questions: BuildQuestion[]; error?: string }> {
  const user = await requireUser();
  const p = prompt.trim();
  if (p.length < 12 || !aiAvailable() || !aiBudgetLeft(user.id)) return { questions: DEFAULT_QUESTIONS };
  return buildQuestions(p);
}

const StartZ = z.object({
  prompt: z.string().trim().min(12).max(4000),
  answers: z.array(z.object({ q: z.string().max(200), a: z.string().max(400) })).max(5),
  name: z.string().trim().max(60).optional(),
});

/** Builds the first draft from the description and the answers, and opens it in the workspace. */
export async function createFromChat(input: z.infer<typeof StartZ>): Promise<{ id?: string; error?: string }> {
  const user = await requireUser();
  const parsed = StartZ.safeParse(input);
  if (!parsed.success) return { error: "Tell me a little more: what you sell and how your team works." };
  const { prompt, answers, name } = parsed.data;
  const answered = answers.filter((x) => x.a.trim());
  const full = answered.length ? `${prompt}\n\nMore about the business:\n${answered.map((x) => `- ${x.q} ${x.a}`).join("\n")}` : prompt;
  if (aiAvailable() && !aiBudgetLeft(user.id)) return { error: "You've used the AI a lot in the last hour. Try again in a little while." };

  let gen;
  try {
    // Template matching (no AI key) works on keywords, so the answers' generic words would only blur it.
    gen = await generateSchema(aiAvailable() ? full : prompt);
  } catch (e) {
    return { error: (e as Error).message || "The AI builder is unavailable right now. Try again, or start from a template." };
  }
  const t = gen.templateId ? template(gen.templateId) : null;
  const crm = await createCrm(user, {
    name: name || gen.name,
    description: prompt.slice(0, 280),
    color: t?.color ?? "#3355FF",
    template: gen.source === "claude" ? "ai" : t!.id,
    schema: gen.schema,
  });

  const mods = gen.schema.modules.map((x) => x.name);
  const chat: ChatMessage[] = [msg("user", prompt)];
  for (const x of answered) chat.push(msg("assistant", x.q), msg("user", x.a));
  chat.push(msg("assistant", [
    `I built “${crm.name}” with ${mods.length} module${mods.length === 1 ? "" : "s"}: ${list(mods)}.`,
    gen.source === "template" ? `The AI isn't connected on this server yet, so I started from the closest template (${t!.name}).` : "",
    "It's saved as a draft, so nothing is live yet. Look it over in the preview, and tell me what to change, like “Add a GST number to Companies”.",
  ].filter(Boolean).join(" ")));
  if (gen.dropped?.length) {
    chat.push(msg("assistant", `You'd also need ${list(gen.dropped)}. The Free plan includes 3 modules, so a 4th module is on a paid plan. Upgrade and ask me to add it.`, "upgrade"));
  }
  await updateCrm(crm.id, (c) => { c.chat = chat; });
  await audit(crm.id, user.email, "crm.created", crm.name, { source: gen.source, via: "ai-builder" });
  return { id: crm.id };
}

/**
 * One chat turn on an existing CRM: the AI changes the draft and the result is saved as the draft
 * (nothing goes live until Publish). Unsaved edits from the Modules pane come along in `draft`.
 */
export async function chatChange(crmId: string, draft: { schema: CrmSchema; name: string; color: string }, message: string): Promise<{
  error?: string; schema?: CrmSchema; chat?: ChatMessage[]; changed?: boolean;
}> {
  const { user, crm } = await requireCrmOwner(crmId);
  const text = message.trim().slice(0, 2000);
  if (text.length < 2) return { error: "Type what you'd like to change." };
  const parsed = SchemaZ.safeParse(draft.schema);
  if (!parsed.success) return { error: "The draft has a problem I can't work from. Check the Modules page and save it first." };
  const current = sanitizeSchema(parsed.data as CrmSchema);
  const p = plan(crm.plan);
  const limit = p.limits.modules;

  const reply = async (answer: ChatMessage, schema?: CrmSchema) => {
    await updateCrm(crmId, (c) => {
      if (schema) {
        c.schema = schema;
        c.name = draft.name.trim().slice(0, 60) || c.name;
        if (/^#[0-9a-fA-F]{6}$/.test(draft.color)) c.color = draft.color;
      }
      c.chat = [...(c.chat ?? []), msg("user", text), answer].slice(-CHAT_KEEP);
    });
    if (schema) revalidatePath(`/app/crm/${crmId}`, "layout");
  };

  if (!aiAvailable()) {
    await reply(msg("assistant", "AI changes need an AI key (Gemini or Claude), which isn't connected on this server yet. You can still change modules and fields by hand on the Modules page.", "error"));
    return { chat: (await requireCrmOwner(crmId)).crm.chat, changed: false };
  }
  if (!aiBudgetLeft(user.id)) return { error: "You've made a lot of AI changes in the last hour. Try again in a little while." };

  let out;
  try {
    out = await editSchema(current, text, limit);
  } catch (e) {
    return { error: e instanceof z.ZodError ? "My answer didn't fit the builder. Try saying it another way." : (e as Error).message || "That didn't work. Try again." };
  }
  if (out.schema.modules.length > limit) {
    await reply(msg("assistant", `That needs ${out.schema.modules.length} modules. The ${p.name} plan includes ${limit}, so module ${limit + 1} is on a paid plan. Upgrade to add it, or ask me to change one of your current modules instead.`, "upgrade"));
    return { chat: (await requireCrmOwner(crmId)).crm.chat, changed: false };
  }
  const next = sanitizeSchema(out.schema);
  await reply(msg("assistant", `${out.summary} Saved as a draft.`), next);
  await audit(crmId, user.email, "schema.ai_edited", text.slice(0, 200));
  return { schema: next, chat: (await requireCrmOwner(crmId)).crm.chat, changed: true };
}

/** Clears the conversation (the CRM itself is untouched). */
export async function clearChat(crmId: string): Promise<void> {
  await requireCrmOwner(crmId);
  await updateCrm(crmId, (c) => { c.chat = []; });
}
