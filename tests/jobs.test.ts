import { test } from "node:test";
import assert from "node:assert/strict";
import { backupName, backupsToPrune, dueReminders, isLocked, LOCK_MS, nextAttempt, pruneAttempts, retentionCutoff } from "../src/lib/jobs-core.ts";
import type { Activity } from "../src/lib/types.ts";

// Background jobs and login throttling (src/lib/jobs-core.ts). Run: npm test

const task = (o: Partial<Activity>): Activity => ({ id: "t", module: "leads", recordId: "r", kind: "task", body: "Call", by: "a@x.com", at: "2026-01-01", assignee: "b@x.com", ...o });

test("reminds open, assigned tasks that are due, once per due date", () => {
  const list = [
    task({ id: "due", due: "2026-12-04" }),
    task({ id: "overdue", due: "2026-12-01" }),
    task({ id: "future", due: "2026-12-05" }),
    task({ id: "done", due: "2026-12-01", done: true }),
    task({ id: "nobody", due: "2026-12-01", assignee: undefined }),
    task({ id: "sent", due: "2026-12-01", reminded: "2026-12-01" }),
    task({ id: "moved", due: "2026-12-03", reminded: "2026-11-30" }),
    { ...task({ id: "note" }), kind: "note" as const, due: "2026-12-01" },
  ];
  assert.deepEqual(dueReminders(list, "2026-12-04").map((t) => t.id), ["due", "overdue", "moved"]);
});

test("retention cutoff is N days back", () => {
  assert.equal(retentionCutoff(30, Date.parse("2026-12-31T00:00:00Z")), "2026-12-01T00:00:00.000Z");
});

test("backups keep the newest N and ignore other files", () => {
  const names = ["beyoncrm-2026-12-01.json", "beyoncrm-2026-12-03.json", "beyoncrm-2026-12-02.json", "notes.txt", "beyoncrm-2026-12-04.json.tmp"];
  assert.deepEqual(backupsToPrune(names, 2), ["beyoncrm-2026-12-01.json"]);
  assert.equal(backupName(new Date("2026-12-04T10:00:00Z")), "beyoncrm-2026-12-04.json");
});

test("five failures lock for 15 minutes, then the count starts over", () => {
  const t0 = 1_000_000;
  let a = undefined as ReturnType<typeof nextAttempt> | undefined;
  for (let i = 0; i < 4; i++) a = nextAttempt(a, t0);
  assert.equal(isLocked(a, t0), false);
  a = nextAttempt(a, t0);
  assert.equal(isLocked(a, t0), true);
  assert.equal(isLocked(a, t0 + LOCK_MS + 1), false);
  assert.equal(nextAttempt(a, t0 + LOCK_MS + 1).n, 1);
  const table = { old: { n: 5, until: t0 - 1 }, live: { n: 2, until: t0 + 10 } };
  pruneAttempts(table, t0);
  assert.deepEqual(Object.keys(table), ["live"]);
});
