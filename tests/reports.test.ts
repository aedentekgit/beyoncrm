import { test } from "node:test";
import assert from "node:assert/strict";
import { byOption, createdSince, lastMonths, monthGrid, perMonth, rangeOf, shiftMonth, taskStats, tasksByAssignee, validMonth } from "../src/lib/reports-core.ts";
import type { Activity, CrmRecord } from "../src/lib/types.ts";

// Reports aggregation (src/lib/reports-core.ts). Run: npm test

const rec = (createdAt: string, data: Record<string, unknown> = {}): CrmRecord => ({ id: createdAt, data, createdAt, updatedAt: createdAt, createdBy: "a" });

test("months run oldest first and cross the year", () => {
  assert.deepEqual(lastMonths(3, new Date("2027-01-15T00:00:00Z")), ["2026-11", "2026-12", "2027-01"]);
});

test("records per month and since a date", () => {
  const rs = [rec("2026-11-02T00:00:00Z"), rec("2026-12-01T00:00:00Z"), rec("2026-12-20T00:00:00Z"), rec("2025-01-01T00:00:00Z")];
  assert.deepEqual(perMonth(rs, ["2026-11", "2026-12"]), [{ month: "2026-11", n: 1 }, { month: "2026-12", n: 2 }]);
  assert.equal(createdSince(rs, "2026-12-01T00:00:00Z"), 2);
});

test("breakdown by option with value sums and an empty bucket", () => {
  const rs = [rec("1", { s: "New", v: 100 }), rec("2", { s: "Won", v: "250" }), rec("3", { s: "Won", v: 50 }), rec("4", {})];
  assert.deepEqual(byOption(rs, "s", ["New", "Won", "Lost"], "v"), [
    { option: "New", n: 1, sum: 100 }, { option: "Won", n: 2, sum: 300 }, { option: "Lost", n: 0, sum: 0 }, { option: "", n: 1, sum: 0 },
  ]);
  assert.equal(byOption([rec("1", { s: "New" })], "s", ["New"]).length, 1);
});

test("task stats and per-person table", () => {
  const t = (o: Partial<Activity>): Activity => ({ id: "x", module: "m", recordId: "r", kind: "task", body: "", by: "", at: "", ...o });
  const list = [
    t({ assignee: "a", due: "2026-12-01" }),
    t({ assignee: "a", due: "2026-12-10" }),
    t({ assignee: "b", done: true, doneAt: "2026-12-02T00:00:00Z" }),
    t({ done: true, doneAt: "2026-10-01T00:00:00Z" }),
    { ...t({}), kind: "note" as const },
  ];
  assert.deepEqual(taskStats(list, "2026-12-04", "2026-11-04T00:00:00Z"), { open: 2, overdue: 1, doneRecently: 1, rate: 50 });
  assert.deepEqual(tasksByAssignee(list, "2026-12-04"), [
    { who: "a", open: 2, overdue: 1, done: 0 }, { who: "b", open: 0, overdue: 0, done: 1 }, { who: "", open: 0, overdue: 0, done: 1 },
  ]);
});

test("calendar weeks start on Monday and cover the whole month", () => {
  const w = monthGrid("2026-12");
  assert.equal(w[0][0], "2026-11-30");
  assert.equal(w.at(-1)!.at(-1), "2027-01-03");
  assert.ok(w.every((x) => x.length === 7));
  assert.equal(monthGrid("2027-02").length, 4, "Feb 2027 starts on a Monday and fits 4 weeks");
  assert.equal(monthGrid("2026-02").length, 5);
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(validMonth("2026-13"), undefined);
  assert.equal(rangeOf("nope"), "6m");
});
