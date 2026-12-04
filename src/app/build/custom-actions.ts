"use server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { id, mutate, now, read } from "@/lib/db";
import { dropCrm } from "@/lib/purge";
import { createCrm, updateCrm } from "@/lib/crm";
import { friendlyError, launchCrmApp, totalumEnabled } from "@/lib/totalum";
import type { StudioApp } from "@/lib/types";

/*
 * Custom CRM: after the quick questions, the customer can have the whole CRM written by Totalum's AI
 * instead of the Quick CRM engine. Each build spends the platform's Totalum credits, so Free accounts
 * get one Custom CRM (first version and a few changes), and builds per person are rate-limited.
 */

const COLORS = ["#3355FF", "#0E9F6E", "#7C3AED", "#E11D48", "#EA580C", "#0891B2"];
const starts = new Map<string, number[]>();
function startsLeft(userId: string): boolean {
  const recent = (starts.get(userId) ?? []).filter((t) => t > Date.now() - 3_600_000);
  if (recent.length >= 3) return false;
  starts.set(userId, [...recent, Date.now()]);
  return true;
}

const Z = z.object({
  prompt: z.string().trim().min(12).max(4000),
  answers: z.array(z.object({ q: z.string().max(200), a: z.string().max(400) })).max(5),
  name: z.string().trim().max(60).optional(),
});

/** Guesses a short CRM name from the description ("Build a hospital CRM" → "Hospital CRM"). */
function nameFrom(prompt: string) {
  const m = prompt.match(/\b(?:for|an?)\s+([a-z][a-z &'-]{2,30}?)(?:\s+(?:crm|business|company|clinic|team)\b|[.,]|$)/i);
  const base = (m?.[1] ?? "My").trim().replace(/\b\w/g, (x) => x.toUpperCase());
  return /crm$/i.test(base) ? base : `${base} CRM`;
}

export async function createCustomCrm(input: z.infer<typeof Z>): Promise<{ id?: string; error?: string }> {
  const user = await requireUser();
  if (!totalumEnabled()) return { error: "Custom CRMs aren't switched on yet. Choose Quick CRM, or contact support." };
  const parsed = Z.safeParse(input);
  if (!parsed.success) return { error: "Tell me a little more: what your business does and how your team works." };
  const { prompt, answers, name } = parsed.data;

  const freeCustom = read().crms.filter((c) => c.ownerId === user.id && c.kind === "custom" && c.plan === "free");
  if (freeCustom.length >= 1) {
    return { error: `Your Free account already has a Custom CRM (“${freeCustom[0].name}”). Upgrade it to a paid plan, or delete it, to build another. Quick CRMs are always available.` };
  }
  if (!startsLeft(user.id)) return { error: "You've started a few builds in the last hour. Try again in a little while." };

  const answered = answers.filter((x) => x.a.trim());
  const brief = answered.length ? `${prompt}\n\nMore about the business:\n${answered.map((x) => `- ${x.q} ${x.a}`).join("\n")}` : prompt;
  const crmName = (name || nameFrom(prompt)).slice(0, 60);
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];

  // The CRM record first: it gives the app a unique, readable address.
  const crm = await createCrm(user, { name: crmName, description: prompt.slice(0, 280), color, template: "custom", schema: { modules: [] } });
  let launched;
  try {
    launched = await launchCrmApp(crm.name, crm.slug, brief, color, user.email);
  } catch (e) {
    // Nothing was built: take the empty CRM away again.
    await mutate((db) => dropCrm(db, crm.id));
    return { error: friendlyError(e) };
  }
  const at = now();
  const msg = (role: "user" | "agent", text: string) => ({ id: id("s_"), role, text, at });
  const app: StudioApp = {
    projectId: launched.projectId, label: crm.name, createdAt: at, createdBy: user.email, updatedAt: at,
    agent: "building", stage: "queued", runId: launched.runId, changes: 0,
    chat: [
      msg("user", prompt),
      ...answered.flatMap((x) => [msg("agent", x.q), msg("user", x.a)]),
      msg("agent", "Got it. I'm writing your CRM now: sign-in and roles, your records, a pipeline, a dashboard and more. The first version takes a few minutes; it appears on the right when it's ready, and you can keep this page open or come back later."),
    ],
  };
  await updateCrm(crm.id, (c) => { c.kind = "custom"; c.app = app; });
  await audit(crm.id, user.email, "crm.created", crm.name, { source: "totalum", via: "ai-builder", projectId: launched.projectId });
  return { id: crm.id };
}
