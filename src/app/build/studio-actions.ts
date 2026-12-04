"use server";
import { z } from "zod";
import { requireCrmOwner } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { id, now } from "@/lib/db";
import { updateCrm } from "@/lib/crm";
import { FREE_CUSTOM_CHANGES, plan } from "@/lib/plans";
import {
  agentProgress, agentStatus, deployApp, deployStatus, friendlyError, getApp, launchApp, listVersions, restoreVersion, sendPrompt, totalumEnabled, codeStudioOn,
  type AppVersion,
} from "@/lib/totalum";
import type { Crm, StudioApp, StudioMessage } from "@/lib/types";

/*
 * Code Studio: the customer chats with Totalum's agent, which builds a hosted app for their CRM.
 * Every build spends the platform's Totalum credits, so each step checks the plan, a per-person
 * budget and the app's own monthly cap (set at launch, see lib/totalum APP_CREDIT_LIMITS).
 */

const CHAT_KEEP = 120;
type Result = { app?: StudioApp; error?: string; upgrade?: boolean };

// Prompts cost credits: at most 12 builds or changes per person per hour (in memory, per server).
const runs = new Map<string, number[]>();
function budgetLeft(userId: string): boolean {
  const recent = (runs.get(userId) ?? []).filter((t) => t > Date.now() - 3_600_000);
  if (recent.length >= 12) return false;
  runs.set(userId, [...recent, Date.now()]);
  return true;
}

const say = (role: StudioMessage["role"], text: string, tone?: StudioMessage["tone"], at = now(), key?: string): StudioMessage =>
  ({ id: key ?? id("s_"), role, text: text.slice(0, 6000), at, ...(tone ? { tone } : {}) });

/**
 * Who may act on an app: a Custom CRM's own app works on every plan (Free has limits, checked per action);
 * Code Studio apps need Pro or Business.
 */
async function gate(crmId: string, projectId?: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  const p = plan(crm.plan);
  const custom = crm.kind === "custom" && !!projectId && crm.app?.projectId === projectId;
  if (!custom && !p.codeStudio) return { error: "Code Studio is part of the Pro and Business plans.", upgrade: true } as const;
  if (crm.suspended) return { error: "This CRM is suspended. Contact support." } as const;
  if (!totalumEnabled()) return { error: "The app builder isn't switched on yet. Contact support." } as const;
  return { user, crm, p, custom } as const;
}

const findApp = (crm: Crm, projectId: string) => (crm.app?.projectId === projectId ? crm.app : crm.studio?.find((a) => a.projectId === projectId));

async function saveApp(crmId: string, projectId: string, fn: (a: StudioApp, c: Crm) => void): Promise<StudioApp | undefined> {
  let out: StudioApp | undefined;
  await updateCrm(crmId, (c) => {
    const a = findApp(c, projectId);
    if (!a) return;
    fn(a, c);
    a.chat = a.chat.slice(-CHAT_KEEP);
    a.updatedAt = now();
    out = structuredClone(a);
  });
  return out;
}

const NewZ = z.object({
  label: z.string().trim().min(2, "Give the app a short name.").max(60),
  brief: z.string().trim().min(20, "Describe the app in a sentence or two, so the agent knows what to build.").max(4000),
});

/** Creates a new app for this CRM and starts its first build. */
export async function studioCreate(crmId: string, input: { label: string; brief: string }): Promise<Result> {
  const g = await gate(crmId);
  if ("error" in g) return g;
  if (!codeStudioOn()) return { error: "Code Studio isn't available right now. Contact support." };
  const { user, crm, p } = g;
  const parsed = NewZ.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the name and description." };
  const apps = crm.studio ?? [];
  if (apps.length >= p.studioApps) {
    return p.id === "business"
      ? { error: `This CRM has ${apps.length} apps, the most the ${p.name} plan includes. Contact support for more.` }
      : { error: `The ${p.name} plan includes ${p.studioApps} apps per CRM. Business includes 10.`, upgrade: true };
  }
  if (!budgetLeft(user.id)) return { error: "You've sent a lot of builds in the last hour. Try again in a little while." };

  let launched;
  try {
    launched = await launchApp(crm, parsed.data.label, parsed.data.brief, user.email);
  } catch (e) {
    return { error: friendlyError(e) };
  }
  const at = now();
  const app: StudioApp = {
    projectId: launched.projectId, label: parsed.data.label, createdAt: at, createdBy: user.email, updatedAt: at,
    agent: "building", stage: "queued", runId: launched.runId,
    chat: [say("user", parsed.data.brief, undefined, at), say("agent", "Got it. I'm building the first version now. It usually takes a few minutes; the preview appears here when it's ready.", undefined, at)],
  };
  await updateCrm(crmId, (c) => { c.studio = [...(c.studio ?? []), app]; });
  await audit(crmId, user.email, "studio.app_created", parsed.data.label, { projectId: launched.projectId });
  return { app };
}

/** Sends a change request to the app's agent. */
export async function studioPrompt(crmId: string, projectId: string, message: string): Promise<Result> {
  const g = await gate(crmId, projectId);
  if ("error" in g) return g;
  const { user, crm } = g;
  const app = findApp(crm, projectId);
  if (!app) return { error: "That app wasn't found." };
  const text = message.trim().slice(0, 4000);
  if (text.length < 2) return { error: "Type what you'd like to change." };
  if (app.agent === "building") return { error: "The app is still working on your last request. Wait for it to finish, then send the next one." };
  if (g.custom && !g.p.canPublish && (app.changes ?? 0) >= FREE_CUSTOM_CHANGES) {
    return { error: `The Free plan includes the first version and ${FREE_CUSTOM_CHANGES} changes. Upgrade to keep changing your CRM and to publish it.`, upgrade: true };
  }
  if (!budgetLeft(user.id)) return { error: "You've sent a lot of changes in the last hour. Try again in a little while." };

  let r;
  try {
    r = await sendPrompt(projectId, text);
  } catch (e) {
    return { error: friendlyError(e) };
  }
  const saved = await saveApp(crmId, projectId, (a) => {
    a.agent = "building";
    a.stage = "queued";
    a.runId = r.runId ?? a.runId;
    a.changes = (a.changes ?? 0) + 1;
    a.chat.push(say("user", text));
  });
  await audit(crmId, user.email, "studio.prompted", text.slice(0, 200), { projectId });
  return { app: saved };
}

const AGENT_TYPES = new Set(["regular", "finished", "error", "limit-reached", "individual"]);
const FAILURES: Record<string, string> = {
  INSUFFICIENT_CREDITS: "Code Studio paused this run. Try again later or contact support.",
  PROJECT_CREDIT_LIMIT_REACHED: "This app has used its building allowance for this month. It resets at the start of next month.",
  RUN_TIMED_OUT: "That change took too long and was stopped. Try asking for a smaller step.",
  RUN_INTERRUPTED: "That run was interrupted. Send the request again.",
  CONTENT_BLOCKED: "That request can't be built. Try describing it differently.",
};

/** Reads the app's latest state from Totalum (free calls) and records new agent messages. */
export async function studioPoll(crmId: string, projectId: string): Promise<Result> {
  const g = await gate(crmId, projectId);
  if ("error" in g) return g;
  const app = findApp(g.crm, projectId);
  if (!app) return { error: "That app wasn't found." };

  try {
    const [st, info] = await Promise.all([agentStatus(projectId), getApp(projectId)]);
    const progress = await agentProgress(projectId).catch(() => null);
    const dep = app.deploy?.status === "deploying" ? await deployStatus(projectId).catch(() => null) : null;

    const saved = await saveApp(crmId, projectId, (a, c) => {
      const runId = st.runId ?? a.runId ?? "run";
      const seen = new Set(a.chat.map((m) => m.id));
      for (const m of st.realtimeConversation ?? []) {
        if (m.author !== "agent" || !AGENT_TYPES.has(m.messageType) || !m.message?.trim()) continue;
        const key = `t_${runId}_${m.createdAt}_${m.messageType}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const text = m.messageType === "limit-reached" ? "Code Studio stopped: the building allowance ran out. Try again later or contact support." : m.message;
        a.chat.push(say("agent", text, m.messageType === "error" || m.messageType === "limit-reached" ? "error" : undefined, m.createdAt, key));
      }

      // Right after a prompt, status can still describe the previous run: keep showing "building".
      const stale = a.agent === "building" && !!a.runId && !!st.runId && st.runId !== a.runId && st.status !== "init"
        && Date.now() - Date.parse(a.chat.at(-1)?.at ?? a.updatedAt) < 5 * 60_000;
      const failed = !stale && progress?.state === "failed" && (!progress.runId || progress.runId === runId);
      a.agent = stale || st.status === "init" ? "building" : failed ? "error" : "ready";
      a.stage = a.agent === "building" ? progress?.stage ?? a.stage : undefined;

      // A version restore runs on its own for a few minutes.
      if (a.restoring) {
        if (info.recovery?.status === "recovering") { a.agent = "building"; a.stage = "restoring"; }
        else if (info.recovery?.status === "error") {
          a.chat.push(say("agent", `Restoring ${a.restoring.label} didn't finish. ${info.recovery.errorMessage ?? ""}`.trim(), "error"));
          a.restoring = undefined;
        } else if (Date.now() - Date.parse(a.restoring.at) > 20_000) {
          a.chat.push(say("agent", `Restored ${a.restoring.label} in the preview. Publish to put it live.`));
          a.restoring = undefined;
        } else { a.agent = "building"; a.stage = "restoring"; }
      }
      if (!stale) a.runId = runId;
      if (failed && !a.chat.some((m) => m.id === `f_${runId}`)) {
        a.chat.push(say("agent", FAILURES[progress?.failure ?? ""] ?? "That run didn't finish. Send the request again, or say it a different way.", "error", undefined, `f_${runId}`));
      }
      if (info.previewUrl) a.previewUrl = info.previewUrl;
      if (info.liveUrl) a.liveUrl = info.liveUrl;
      if (typeof info.creditsSpent === "number") a.creditsSpent = info.creditsSpent;

      if (dep?.status === "success" && a.deploy) {
        a.deploy = { status: "success", at: now() };
        a.liveUrl = dep.liveUrl ? `https://${dep.liveUrl.replace(/^https?:\/\//, "")}` : a.liveUrl;
        a.chat.push(say("agent", g.custom ? "Your CRM is live." : "Your app is published.", "live"));
        if (g.custom) c.status = "live";
      } else if (dep?.status === "error" && a.deploy) {
        const why = dep.errorDetails?.title || dep.errorDetails?.message || "The publish didn't finish.";
        a.deploy = { status: "error", at: now(), error: why.slice(0, 300) };
        a.chat.push(say("agent", `Publishing failed: ${why}${dep.errorDetails?.fixSummary ? `\n\n${dep.errorDetails.fixSummary}` : ""}`, "error"));
      }
    });
    return { app: saved };
  } catch (e) {
    return { error: friendlyError(e), app };
  }
}

/** Publishes the app's current version to its live address. */
export async function studioDeploy(crmId: string, projectId: string): Promise<Result> {
  const g = await gate(crmId, projectId);
  if ("error" in g) return g;
  const app = findApp(g.crm, projectId);
  if (!app) return { error: "That app wasn't found." };
  if (g.custom && !g.p.canPublish) return { error: "Publishing needs a paid plan. Your CRM stays saved as it is.", upgrade: true };
  if (app.agent === "building") return { error: "Wait for the app to finish its current change, then publish." };
  if (app.deploy?.status === "deploying") return { app };
  try {
    await deployApp(projectId);
  } catch (e) {
    return { error: friendlyError(e) };
  }
  const saved = await saveApp(crmId, projectId, (a) => {
    a.deploy = { status: "deploying", at: now() };
    a.chat.push(say("agent", g.custom ? "Putting your CRM live. This takes a minute or two." : "Publishing your app. This takes a minute or two."));
  });
  await audit(crmId, g.user.email, "studio.published", app.label, { projectId });
  return { app: saved };
}

// ---- Versions (Custom CRMs) ----------------------------------------------------------------

/** Saved versions of the app, newest first (a free call). */
export async function appVersions(crmId: string, projectId: string): Promise<{ versions?: AppVersion[]; error?: string }> {
  const g = await gate(crmId, projectId);
  if ("error" in g) return g;
  if (!findApp(g.crm, projectId)) return { error: "That app wasn't found." };
  try {
    return { versions: await listVersions(projectId) };
  } catch (e) {
    return { error: friendlyError(e) };
  }
}

/** Puts the preview back to an older version. The live site changes only on the next publish. */
export async function appRestore(crmId: string, projectId: string, versionId: string, label: string): Promise<Result> {
  const g = await gate(crmId, projectId);
  if ("error" in g) return g;
  const app = findApp(g.crm, projectId);
  if (!app) return { error: "That app wasn't found." };
  if (app.agent === "building") return { error: "Wait for the current change to finish, then restore." };
  if (!budgetLeft(g.user.id)) return { error: "You've made a lot of changes in the last hour. Try again in a little while." };
  try {
    await restoreVersion(projectId, versionId);
  } catch (e) {
    return { error: friendlyError(e) };
  }
  const name = label.slice(0, 60) || "that version";
  const saved = await saveApp(crmId, projectId, (a) => {
    a.agent = "building";
    a.stage = "restoring";
    a.restoring = { versionId, label: name, at: now() };
    a.chat.push(say("agent", `Restoring ${name}. This takes a few minutes; the preview updates when it's done.`));
  });
  await audit(crmId, g.user.email, "app.version_restored", name, { projectId, versionId });
  return { app: saved };
}
