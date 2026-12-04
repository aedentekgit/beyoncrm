import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { FILES_DIR } from "./db";
import type { Database } from "./types";

/**
 * Removes a CRM and everything that belongs to it from the database: records, notes and tasks,
 * file entries, notifications, saved views and its audit log. Call inside mutate(), then pass the
 * id to removeCrmFiles() to delete its uploaded files from disk.
 */
export function dropCrm(db: Database, crmId: string) {
  db.crms = db.crms.filter((c) => c.id !== crmId);
  delete db.records[crmId];
  delete db.activities[crmId];
  db.audit = db.audit.filter((a) => a.crmId !== crmId);
  db.files = db.files.filter((f) => f.crmId !== crmId);
  db.notifications = db.notifications.filter((n) => n.crmId !== crmId);
  db.views = db.views.filter((v) => v.crmId !== crmId);
}

/** Attachments and the logo live in one folder per CRM. */
export function removeCrmFiles(crmId: string) {
  return fs.rm(path.join(FILES_DIR, crmId), { recursive: true, force: true });
}
