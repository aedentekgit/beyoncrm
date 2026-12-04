import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, conditionHolds, fillTemplate, matchingRules, ruleFields } from "../src/lib/automations-core.ts";
import type { Automation, Field } from "../src/lib/types.ts";

// Automation rule matching (src/lib/automations-core.ts). Run: npm test

const rule = (o: Partial<Automation>): Automation => ({
  id: "r", name: "R", module: "deals", enabled: true, trigger: { kind: "created" },
  action: { kind: "notify", to: "a@x.com", text: "" }, createdBy: "a@x.com", createdAt: "", ...o,
});

test("created rules fire on create only, in their own module, when enabled", () => {
  const rules = [rule({ id: "a" }), rule({ id: "b", module: "leads" }), rule({ id: "c", enabled: false })];
  assert.deepEqual(matchingRules(rules, "deals", { kind: "created", data: {} }).map((r) => r.id), ["a"]);
  assert.deepEqual(matchingRules(rules, "deals", { kind: "changed", before: {}, after: { x: 1 } }), []);
});

test("field rules fire when the field changes, to any value or a given one", () => {
  const any = rule({ id: "any", trigger: { kind: "field", field: "stage" } });
  const won = rule({ id: "won", trigger: { kind: "field", field: "stage", value: "Won" } });
  const vip = rule({ id: "vip", trigger: { kind: "field", field: "vip", value: "yes" } });
  const ids = (before: Record<string, unknown>, after: Record<string, unknown>) =>
    matchingRules([any, won, vip], "deals", { kind: "changed", before, after }).map((r) => r.id);
  assert.deepEqual(ids({ stage: "New" }, { stage: "Won" }), ["any", "won"]);
  assert.deepEqual(ids({ stage: "New" }, { stage: "Lost" }), ["any"]);
  assert.deepEqual(ids({ stage: "Won" }, { stage: "Won", name: "x" }), []);
  assert.deepEqual(ids({ vip: false }, { vip: true }), ["vip"]);
});

test("templates and due dates", () => {
  assert.equal(fillTemplate("Call {{title}} ({{ by }}) {{nope}}", { title: "Acme", by: "a@x.com" }), "Call Acme (a@x.com) ");
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
});

test("rules can't watch or set encrypted, relation or long text fields", () => {
  const f = (key: string, type: Field["type"], sensitive = false): Field => ({ id: key, key, label: key, type, sensitive });
  assert.deepEqual(ruleFields([f("a", "text"), f("b", "text", true), f("c", "relation"), f("d", "longtext"), f("e", "select")]).map((x) => x.key), ["a", "e"]);
});

test("conditions must hold on the record after the change", () => {
  const r = rule({ id: "big", trigger: { kind: "field", field: "stage", value: "Won" }, conditions: [{ field: "region", op: "is", value: "South" }] });
  const run = (after: Record<string, unknown>) => matchingRules([r], "deals", { kind: "changed", before: { stage: "New" }, after }).length;
  assert.equal(run({ stage: "Won", region: "South" }), 1);
  assert.equal(run({ stage: "Won", region: "North" }), 0);
  assert.equal(conditionHolds({ field: "tags", op: "is", value: "VIP" }, { tags: ["VIP", "New"] }), true);
  assert.equal(conditionHolds({ field: "tags", op: "not", value: "VIP" }, { tags: ["New"] }), true);
  assert.equal(conditionHolds({ field: "x", op: "empty" }, { x: "" }), true);
  assert.equal(conditionHolds({ field: "x", op: "filled" }, { x: false }), true, "a ticked-off checkbox is a value");
});
