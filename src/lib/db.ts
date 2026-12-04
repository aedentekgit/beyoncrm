import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Database } from "./types";

/**
 * Storage layer.
 *
 * v0.1 keeps everything in one JSON file with atomic writes, so the app runs with
 * zero infrastructure. Every read and write goes through `read()` / `mutate()`,
 * which is the seam where a Postgres adapter (schema per tenant, see docs/ARCHITECTURE.md)
 * replaces this file without touching pages or actions.
 */
export const DATA_DIR = process.env.BEYONCRM_DATA_DIR || path.join(process.cwd(), "data");
export const DB_FILE = path.join(DATA_DIR, "beyoncrm.json");

const empty = (): Database => ({ users: [], sessions: [], crms: [], records: {}, audit: [], tokens: [], activities: {}, files: [], notifications: [], views: [], settings: {}, throttle: {}, automations: {}, queue: [] });

/** Uploaded files live next to the data file, one folder per CRM. */
export const FILES_DIR = path.join(DATA_DIR, "files");

// Next.js can load this module more than once (pages, route handlers and server actions
// live in separate bundles), so the cache and write queue are process-global, and a cache
// is re-read whenever the file changed on disk.
const g = globalThis as unknown as { __bcrm?: { cache: Database | null; mtime: number; checkedAt: number; queue: Promise<unknown> } };
const state = (g.__bcrm ??= { cache: null, mtime: 0, checkedAt: 0, queue: Promise.resolve() });

/**
 * One page render calls read() hundreds of times (every list, title and lookup). Checking the file
 * on disk each time is wasted work, so reads reuse the cache for 250 ms; writes always check.
 */
const RECHECK_MS = 250;

function load(fresh = false): Database {
  if (!fresh && state.cache && Date.now() - state.checkedAt < RECHECK_MS) return state.cache;
  state.checkedAt = Date.now();
  let mtime = 0;
  try {
    mtime = fs.statSync(DB_FILE).mtimeMs;
  } catch {}
  if (state.cache && mtime === state.mtime) return state.cache;
  try {
    state.cache = { ...empty(), ...JSON.parse(fs.readFileSync(DB_FILE, "utf8")) } as Database;
  } catch {
    state.cache = state.cache ?? empty();
  }
  state.mtime = mtime;
  return state.cache;
}

function persist(db: Database) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
  state.mtime = fs.statSync(DB_FILE).mtimeMs;
}

export function read(): Database {
  return load();
}

/** Serialised read-modify-write. */
export function mutate<T>(fn: (db: Database) => T): Promise<T> {
  const run = state.queue.then(() => {
    const db = load(true);
    const result = fn(db);
    persist(db);
    return result;
  });
  state.queue = run.catch(() => undefined);
  return run;
}

export function id(prefix = ""): string {
  return prefix + crypto.randomBytes(9).toString("base64url");
}

export const now = () => new Date().toISOString();
