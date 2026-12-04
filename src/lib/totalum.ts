import "server-only";
import crypto from "node:crypto";
import { config } from "./config";
import type { Crm } from "./types";

/**
 * Totalum API (v2 engine), see docs/totalum-api.md. Powers Code Studio: a customer describes an app,
 * Totalum's agent builds a hosted Next.js app, they refine it by chat and publish it.
 * Every call is server-side; the key never reaches the browser.
 */

const base = () => `${new URL(config("TOTALUM_API_URL") || "https://builder-api.totalum.app").origin}/api/v1/vcaas`;
export const totalumEnabled = () => !!config("TOTALUM_VCAAS_API_KEY");

/**
 * Code Studio and Custom CRM spend the platform's Totalum credits, so customers only see them when the
 * owner switches them on (BEYONCRM_CODE_STUDIO=on, in .env or Admin › Integrations) and a key is saved.
 * Apps that already exist keep working either way.
 */
export const codeStudioOn = () => (config("BEYONCRM_CODE_STUDIO") || "").trim().toLowerCase() === "on" && totalumEnabled();

/**
 * Monthly caps set on every app we create. Totalum's API default (5,000 development credits) is far
 * more than one customer's extension should be able to spend from the platform's balance.
 */
export const APP_CREDIT_LIMITS = { maxDevelopmentCreditsPerMonth: 300, maxInfrastructureCreditsPerMonth: 100 };

export class TotalumError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

type Envelope<T> = { errors: null | { errorCode?: string; errorMessage?: string }; data: T };

async function call<T>(method: string, path: string, body?: unknown): Promise<{ data: T; headers: Headers }> {
  const key = config("TOTALUM_VCAAS_API_KEY");
  if (!key) throw new TotalumError("Code Studio isn't switched on yet.", 0, "NOT_CONFIGURED");
  const url = new URL(base() + path);
  if (!url.pathname.startsWith("/api/v1/vcaas/")) throw new TotalumError("Refused path", 0);
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { "api-key": key, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new TotalumError("Couldn't reach Totalum. Try again in a moment.", 0, "NETWORK");
  }
  const json = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !json || json.errors) {
    const code = json?.errors?.errorCode;
    throw new TotalumError(json?.errors?.errorMessage || `Totalum answered ${res.status}`, res.status, code);
  }
  return { data: json.data, headers: res.headers };
}

/** A message safe to show a customer; the platform's own account problems stay vague on purpose. */
export function friendlyError(e: unknown): string {
  if (!(e instanceof TotalumError)) return "Something went wrong. Try again.";
  // The customer sees a vague message; the server log keeps Totalum's real reason for the platform owner.
  console.warn(`[totalum] ${e.status} ${e.code ?? "no code"}: ${e.message}`);
  switch (e.code) {
    case "NOT_CONFIGURED": return "Code Studio isn't switched on yet. Contact support.";
    case "INSUFFICIENT_CREDITS": case "VCAAS_INSUFFICIENT_CREDITS": case "MAX_PROJECTS_REACHED":
      return "Code Studio can't start new work right now. Try again later or contact support.";
    case "PROJECT_CREDIT_LIMIT_REACHED": return "This app has used its building allowance for this month. It resets at the start of next month.";
    case "AGENT_RUNNING": return "The app is still working on your last request. Wait for it to finish, then send the next one.";
    case "DEPLOYMENT_RUNNING": return "The app is already being published.";
    case "OPERATION_IN_PROGRESS": return "The app is busy with another step. Try again in a minute.";
    case "RATE_LIMITED": case "RATE_LIMIT_EXCEEDED": return "Code Studio is busy. Try again in a minute.";
    case "PROJECT_NOT_FOUND": return "This app no longer exists in Code Studio.";
    case "VALIDATION_ERROR": case "MISSING_PROMPT": return "That request couldn't be sent. Make it shorter or say it differently.";
    case "NETWORK": return e.message;
    default: return e.status >= 500 ? "Code Studio had a temporary problem. Try again in a minute." : "Code Studio couldn't do that. Try again.";
  }
}

/** Free and read-only: proves the key works (Admin › Integrations › Test connection). */
export async function totalumPing(): Promise<{ apps: number | null }> {
  const { headers } = await call<unknown[]>("GET", "/projects?limit=1");
  const n = Number(headers.get("x-total-count"));
  return { apps: Number.isFinite(n) ? n : null };
}

/** 4–35 chars, lowercase letters, digits and single hyphens, starts with a letter, never "-dev-". */
const projectIdFor = (crm: Crm) => idFromSlug(crm.slug);
function idFromSlug(raw: string) {
  const slug = raw.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 18).replace(/-$/, "");
  let id = `bcrm-${slug || "app"}-${crypto.randomBytes(3).toString("hex")}`;
  while (id.includes("-dev-")) id = id.replace("-dev-", "-dv-");
  return id;
}

/** Creates a whole CRM as a Totalum app (Custom CRM) and starts its first build. */
export async function launchCrmApp(name: string, slug: string, brief: string, color: string, ownerEmail: string) {
  const prompt = [
    `Build a complete, production-quality CRM web app called "${name}".`,
    `About the business and what they need:\n${brief}`,
    [
      "Always include, adapted to this business and its industry words:",
      "- Sign-in (the owner is the admin) and team members with roles: admin (everything, manages users), member (adds and edits records), viewer (read only).",
      "- The main records this business tracks (for example people or customers, organisations, deals, orders, appointments) with the fields that matter for it, and links between them.",
      "- A pipeline board (drag cards between stages) wherever the business has stages, plus a table view with search, filters and sorting.",
      "- A record page with notes, tasks with due dates and an activity history of who changed what.",
      "- A home dashboard with the key numbers and today's tasks.",
      "- CSV import and export for the main records.",
      "- Clean, fast, mobile-friendly and accessible design. Never expose personal data to people who shouldn't see it.",
    ].join("\n"),
    `Use ${color} as the brand colour.`,
  ].join("\n\n");
  const { data } = await call<{ projectId: string; agent?: { started?: boolean; runId?: string } }>(
    "POST", "/projects/launch",
    { projectId: idFromSlug(slug), prompt, label: name.slice(0, 80), description: brief.slice(0, 500), engineVersion: "v2", ownerEmail, creditLimits: APP_CREDIT_LIMITS },
  );
  if (data.agent?.started === false) await sendPrompt(data.projectId, prompt);
  return { projectId: data.projectId, runId: data.agent?.runId };
}

export interface AppVersion { id: string; name: string; prompt?: string; createdAt: string; restoreOf?: string }

/** Saved versions, newest first (free). */
export async function listVersions(projectId: string): Promise<AppVersion[]> {
  const { data } = await call<{ versions: { _id: string; name: string; prompt?: string; createdAt: string; recoveredVersionId?: string }[] }>(
    "GET", `/projects/${encodeURIComponent(projectId)}/versions?limit=30`);
  return data.versions.map((v) => ({ id: v._id, name: v.name, prompt: v.prompt, createdAt: v.createdAt, restoreOf: v.recoveredVersionId }));
}

/** Puts the preview back to an older version's code (2 credits, runs for a few minutes). Live is unchanged until publish. */
export async function restoreVersion(projectId: string, versionId: string) {
  await call("POST", `/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}/recover`, {});
}

/** Deletes the app, its preview, live site, databases and versions for good (free). */
export async function deleteProject(projectId: string) {
  await call("DELETE", `/projects/${encodeURIComponent(projectId)}`);
}

/** Creates the app and starts its first build. Returns the id Totalum actually used. */
export async function launchApp(crm: Crm, label: string, brief: string, ownerEmail: string) {
  const prompt = [
    `Build a web app called "${label}" for the business "${crm.name}". It is an extension of their CRM, built with BeyonCRM.`,
    `What they want: ${brief}`,
    `The CRM's data model, to mirror in this app's own database where it helps (modules and their fields as label:type): ${JSON.stringify(
      crm.schema.modules.map((m) => ({ module: m.name, fields: m.fields.map((f) => `${f.label}:${f.type}`) })),
    )}`,
    `Use ${crm.color} as the brand colour. Make it clean, mobile-friendly and accessible. Never log or expose personal data.`,
  ].join("\n\n");
  const { data } = await call<{ projectId: string; agent?: { started?: boolean; runId?: string; message?: string }; warnings?: { step: string; errorMessage: string }[] }>(
    "POST", "/projects/launch",
    { projectId: projectIdFor(crm), prompt, label: label.slice(0, 80), description: brief.slice(0, 500), engineVersion: "v2", ownerEmail, creditLimits: APP_CREDIT_LIMITS },
  );
  // A 200 means the project exists; if the first prompt didn't start, send it again.
  if (data.agent?.started === false) await sendPrompt(data.projectId, prompt);
  return { projectId: data.projectId, runId: data.agent?.runId };
}

export async function sendPrompt(projectId: string, prompt: string) {
  const { data } = await call<{ runId?: string; expectedMinutes?: number }>("POST", `/projects/${encodeURIComponent(projectId)}/agent/start`, { prompt: prompt.slice(0, 40_000) });
  return data;
}

export interface AgentMessage { author: "user" | "agent"; message: string; messageType: string; createdAt: string }

export async function agentStatus(projectId: string) {
  const { data } = await call<{ status: "init" | "done" | "idle"; runId?: string; realtimeConversation?: AgentMessage[]; creditsSpent?: number }>(
    "GET", `/projects/${encodeURIComponent(projectId)}/agent/status`);
  return data;
}

export async function agentProgress(projectId: string) {
  const { data } = await call<null | { runId?: string; state: string; stage: string; files?: unknown[]; failure?: string; previewAt?: string }>("GET", `/projects/${encodeURIComponent(projectId)}/agent/progress`);
  return data;
}

export async function getApp(projectId: string) {
  const { data } = await call<{
    agentProcessStatus: string; temporalDevelopmentProjectUrl?: string; preview?: { url?: string; status?: string };
    productionProjectUrl?: string; deployment: null | { status: string }; totalCreditsSpent?: number; lastBuildError?: { errorMessage: string };
    versionRecovery?: null | { status: "recovering" | "error"; versionId?: string; errorMessage?: string };
  }>("GET", `/projects/${encodeURIComponent(projectId)}`);
  return {
    running: data.agentProcessStatus === "init",
    previewUrl: data.preview?.url || data.temporalDevelopmentProjectUrl || undefined,
    liveUrl: data.deployment?.status === "success" && data.productionProjectUrl ? `https://${data.productionProjectUrl.replace(/^https?:\/\//, "")}` : undefined,
    creditsSpent: data.totalCreditsSpent,
    recovery: data.versionRecovery ?? null,
  };
}

export async function deployApp(projectId: string) {
  const { data } = await call<{ deploymentId: string }>("POST", `/projects/${encodeURIComponent(projectId)}/deployments/deploy`, {});
  return data;
}

export async function deployStatus(projectId: string) {
  const { data } = await call<{ status: "deploying" | "success" | "error" | null; step?: string; liveUrl?: string; errorDetails?: { title?: string; message?: string; fixSummary?: string } }>(
    "GET", `/projects/${encodeURIComponent(projectId)}/deployments/status`);
  return data;
}

/** Deletes every Totalum app a CRM owns (its Custom CRM app and Code Studio apps). Best effort: never blocks a deletion. */
export async function deleteAppsOf(crm: Crm) {
  const ids = [crm.app?.projectId, crm.totalum?.projectId, ...(crm.studio ?? []).map((a) => a.projectId)].filter((x): x is string => !!x);
  if (!ids.length || !totalumEnabled()) return;
  await Promise.all([...new Set(ids)].map((pid) => deleteProject(pid).catch((e) => console.warn(`[totalum] couldn't delete ${pid}:`, (e as Error).message))));
}
