"use client";
import { previewPublish } from "@/app/app/actions";
import type { CrmSchema } from "@/lib/types";
import { confirmDialog } from "./confirm-dialog";

/**
 * Before a live CRM is republished: lists what changes for the team and asks to confirm.
 * Resolves true to go ahead. CRMs that were never published go ahead without asking.
 */
export async function confirmPublishChanges(crmId: string, draft?: CrmSchema): Promise<{ go: boolean; error?: string }> {
  const pv = await previewPublish(crmId, draft).catch(() => null);
  if (!pv) return { go: false, error: "Couldn't check the changes. Try again." };
  if (pv.error) return { go: false, error: pv.error };
  if (pv.first) return { go: true };
  const warns = pv.changes.filter((c) => c.warn).length;
  const go = await confirmDialog(pv.changes.length
    ? {
        title: `Publish ${pv.changes.length === 1 ? "this change" : `these ${pv.changes.length} changes`}?`,
        body: warns
          ? `${warns === 1 ? "One change affects" : `${warns} changes affect`} data your team already entered. Nothing is deleted, and you can roll back from Versions.`
          : `Your team sees ${pv.changes.length === 1 ? "it" : "them"} as soon as you publish. You can roll back from Versions.`,
        items: pv.changes, confirmLabel: "Publish", tone: warns ? "danger" : "default",
      }
    : { title: "No changes to modules or fields", body: "The live CRM already matches this draft. Publish anyway as a new version?", confirmLabel: "Publish", tone: "default" });
  return { go };
}
