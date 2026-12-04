import "server-only";
import { mutate } from "./db";
import { audit } from "./audit";
import { dropRecordExtras, unlinkAll } from "./records";
import { retentionCutoff } from "./jobs-core";
import type { Crm } from "./types";

const lastPurge = new Map<string, number>();

/**
 * Data retention: delete records not updated within the CRM's retention window.
 * Runs when the CRM is opened (at most hourly) and from the daily background job (force).
 */
export async function applyRetention(crm: Crm, force = false) {
  const days = crm.security.retentionDays;
  if (!days) return 0;
  if (!force && (lastPurge.get(crm.id) ?? 0) > Date.now() - 3_600_000) return 0;
  lastPurge.set(crm.id, Date.now());
  const cutoff = retentionCutoff(days);
  let removed = 0;
  const files = await mutate((db) => {
    const gone = new Set<string>();
    for (const [k, list] of Object.entries(db.records[crm.id] ?? {})) {
      const keep = list.filter((r) => r.updatedAt >= cutoff);
      for (const r of list) if (r.updatedAt < cutoff) gone.add(r.id);
      removed += list.length - keep.length;
      db.records[crm.id][k] = keep;
    }
    // Notes, tasks and attachments go with their records.
    return dropRecordExtras(db, crm.id, gone);
  });
  unlinkAll(files);
  if (removed) await audit(crm.id, "system", "retention.purged", undefined, { records: removed, days });
  return removed;
}
