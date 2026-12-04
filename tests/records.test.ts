import { test } from "node:test";
import assert from "node:assert/strict";
import { dedupeKey, findDuplicate, ownerOf, splitMulti } from "../src/lib/records-core.ts";
import type { CrmRecord, Field, Module } from "../src/lib/types.ts";

// Owners, duplicates and multiple choice (src/lib/records-core.ts). Run: npm test

const f = (key: string, type: Field["type"], sensitive = false): Field => ({ id: key, key, label: key, type, sensitive });
const mod: Module = { id: "m", key: "leads", name: "Leads", singular: "Lead", icon: "Users", fields: [f("name", "text"), f("email", "email"), f("phone", "phone"), f("secret", "email", true)] };
const rec = (id: string, data: Record<string, unknown>, extra: Partial<CrmRecord> = {}): CrmRecord => ({ id, data, createdAt: "", updatedAt: "", createdBy: "Maker@x.com", ...extra });

test("owner defaults to the creator, lower-case", () => {
  assert.equal(ownerOf(rec("a", {})), "maker@x.com");
  assert.equal(ownerOf(rec("a", {}, { owner: "boss@x.com" })), "boss@x.com");
});

test("duplicates match email case-insensitively and phones by their last 10 digits", () => {
  const list = [rec("1", { email: "Asha@Example.com" }), rec("2", { phone: "+91 98450 12345" })];
  assert.equal(findDuplicate(mod, list, { email: "asha@example.com " })?.record.id, "1");
  assert.equal(findDuplicate(mod, list, { phone: "098450-12345" })?.record.id, "2");
  assert.equal(findDuplicate(mod, list, { phone: "98450 99999" }), undefined);
  assert.equal(findDuplicate(mod, list, { email: "asha@example.com" }, "1"), undefined, "a record isn't its own duplicate");
  assert.equal(dedupeKey(f("p", "phone"), "123"), "", "too short to compare");
  assert.equal(findDuplicate(mod, [rec("3", { secret: "x@y.com" })], { secret: "x@y.com" }), undefined, "encrypted fields are never compared");
});

test("multiple choice splits on ; and keeps the options' spelling", () => {
  assert.deepEqual(splitMulti("vip; New ;vip;Other", ["VIP", "New"]), { values: ["VIP", "New"], bad: ["Other"] });
});
