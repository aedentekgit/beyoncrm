import type { Activity } from "./types";

/**
 * Pure helpers behind the background jobs (lib/jobs.ts) and login throttling (lib/auth.ts).
 * No I/O here, so tests can import this file directly.
 */

/** Open tasks with an assignee whose due date has arrived and that haven't been reminded for that date yet. */
export function dueReminders(list: Activity[], today: string): Activity[] {
  return list.filter((a) => a.kind === "task" && !a.done && !!a.assignee && !!a.due && a.due <= today && a.reminded !== a.due);
}

/** Records not updated since this ISO time fall outside a retention window of `days`. */
export const retentionCutoff = (days: number, nowMs = Date.now()) => new Date(nowMs - days * 864e5).toISOString();

/** Backup file names look like beyoncrm-2026-12-04.json; returns the ones beyond the newest `keep`. */
export function backupsToPrune(names: string[], keep: number): string[] {
  const ours = names.filter((n) => /^beyoncrm-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort().reverse();
  return ours.slice(keep);
}

export const backupName = (d = new Date()) => `beyoncrm-${d.toISOString().slice(0, 10)}.json`;

/** Login throttling: 5 failures inside 15 minutes locks the key until the window passes. */
export interface Attempt { n: number; until: number }
export const MAX_ATTEMPTS = 5;
export const LOCK_MS = 15 * 60_000;

export const isLocked = (a: Attempt | undefined, nowMs = Date.now()) => !!a && a.n >= MAX_ATTEMPTS && a.until > nowMs;

export function nextAttempt(a: Attempt | undefined, nowMs = Date.now()): Attempt {
  return { n: a && a.until > nowMs ? a.n + 1 : 1, until: nowMs + LOCK_MS };
}

/** Drops expired entries so the table stays small. */
export function pruneAttempts(t: Record<string, Attempt>, nowMs = Date.now()) {
  for (const k of Object.keys(t)) if (t[k].until <= nowMs) delete t[k];
}
