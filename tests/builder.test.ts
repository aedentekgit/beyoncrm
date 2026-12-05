import { test } from "node:test";
import assert from "node:assert/strict";
import { sameSchema, schemaDiff } from "../src/lib/schema-diff.ts";
import { relatedLists } from "../src/lib/records-core.ts";
import { inferSheet, rowInput, toIsoDate, keyFrom, singularOf, moduleNameFrom } from "../src/lib/sheet-core.ts";
import type { CrmRecord, CrmSchema, Field, Module } from "../src/lib/types.ts";

const f = (key: string, type: Field["type"], extra: Partial<Field> = {}): Field => ({ id: `f_${key}`, key, label: key[0].toUpperCase() + key.slice(1), type, ...extra });
const mod = (key: string, fields: Field[], extra: Partial<Module> = {}): Module => ({ id: `m_${key}`, key, name: key[0].toUpperCase() + key.slice(1), singular: key, icon: "Users", fields, ...extra });
const rec = (id: string, data: Record<string, unknown>): CrmRecord => ({ id, data, createdAt: "", updatedAt: "", createdBy: "a@x.io" });

// ---- schemaDiff -----------------------------------------------------------------------

const live: CrmSchema = { modules: [
  mod("deals", [f("name", "text"), f("stage", "select", { options: ["New", "Won", "Lost"] }), f("notes", "longtext")], { pipelineField: "stage" }),
  mod("old", [f("name", "text")]),
] };
const records: Record<string, CrmRecord[]> = {
  deals: [rec("r1", { name: "A", stage: "Lost", notes: "hi" }), rec("r2", { name: "B", stage: "New" })],
  old: [rec("o1", { name: "x" })],
};

test("schemaDiff: no changes", () => {
  assert.deepEqual(schemaDiff(live, structuredClone(live), (k) => records[k] ?? []), []);
});

test("schemaDiff: removals that touch data are warnings, and say nothing is deleted", () => {
  const draft = structuredClone(live);
  draft.modules = draft.modules.filter((m) => m.key !== "old");
  draft.modules[0].fields = draft.modules[0].fields.filter((x) => x.key !== "notes");
  draft.modules[0].fields[1].options = ["New", "Won"];
  const c = schemaDiff(live, draft, (k) => records[k] ?? []);
  assert.equal(c.length, 3);
  assert.ok(c.every((x) => x.warn));
  assert.match(c[0].text, /Old is removed. Its 1 record will be hidden \(not deleted\)/);
  assert.match(c.find((x) => x.text.includes("Notes"))!.text, /1 record has a value/);
  assert.match(c.find((x) => x.text.includes("option"))!.text, /"Lost".*1 record uses it/);
});

test("schemaDiff: additions, renames, required and type changes", () => {
  const draft = structuredClone(live);
  draft.modules.push(mod("tickets", [f("title", "text")]));
  const d = draft.modules[0];
  d.name = "Opportunities";
  d.fields[0].label = "Deal name";
  d.fields[0].required = true;
  d.fields[2].type = "text";
  d.fields.push(f("value", "currency"), f("source", "text", { required: true }));
  const c = schemaDiff(live, draft, (k) => records[k] ?? []).map((x) => `${x.warn ? "!" : "-"} ${x.text}`);
  assert.ok(c.includes("- New module: Tickets (1 field)."));
  assert.ok(c.includes("- Deals is renamed to Opportunities."));
  assert.ok(c.some((x) => x.startsWith("- Opportunities: \"Name\" is renamed to \"Deal name\"")));
  assert.ok(c.some((x) => x === "- Opportunities: \"Deal name\" becomes required."), "every record already has a name");
  assert.ok(c.some((x) => x.startsWith("! Opportunities: \"Notes\" changes from long text to text.")));
  assert.ok(c.includes("- Opportunities: new field \"Value\"."));
  assert.ok(c.some((x) => x.startsWith("! Opportunities: new required field \"Source\". 2 existing records")));
});

// ---- relatedLists ----------------------------------------------------------------------

test("relatedLists finds records linking to this one, per relation field", () => {
  const schema: CrmSchema = { modules: [
    mod("companies", [f("name", "text")]),
    mod("contacts", [f("name", "text"), f("company", "relation", { relation: "companies" })]),
    mod("deals", [f("name", "text"), f("company", "relation", { relation: "companies" }), f("partner", "relation", { relation: "companies", visibleTo: "admins" })]),
  ] };
  const recs: Record<string, CrmRecord[]> = {
    contacts: [rec("c1", { name: "Ann", company: "co1" }), rec("c2", { name: "Bob", company: "co2" })],
    deals: [rec("d1", { name: "Big", company: "co1", partner: "co1" })],
  };
  const all = relatedLists(schema, "companies", "co1", (k) => recs[k] ?? []);
  assert.deepEqual(all.map((x) => `${x.module.key}.${x.field.key}:${x.records.map((r) => r.id).join(",")}`), ["contacts.company:c1", "deals.company:d1", "deals.partner:d1"]);
  const editor = relatedLists(schema, "companies", "co1", (k) => recs[k] ?? [], (_, fl) => fl.visibleTo !== "admins");
  assert.equal(editor.length, 2);
  assert.deepEqual(relatedLists(schema, "contacts", "c1", () => []), []);
});

// ---- sheet-core ------------------------------------------------------------------------

test("toIsoDate reads common formats and rejects bad dates", () => {
  assert.equal(toIsoDate("2026-03-14"), "2026-03-14");
  assert.equal(toIsoDate("14/03/2026"), "2026-03-14");
  assert.equal(toIsoDate("3/14/2026"), "2026-03-14");
  assert.equal(toIsoDate("04/05/2026"), "2026-05-04");
  assert.equal(toIsoDate("04/05/2026", false), "2026-04-05");
  assert.equal(toIsoDate("31/02/2026"), null);
  assert.equal(toIsoDate("hello"), null);
});

test("keyFrom, singularOf and moduleNameFrom", () => {
  const used = new Set<string>();
  assert.equal(keyFrom("Deal value (₹)", used), "dealValue");
  assert.equal(keyFrom("Deal value", used), "dealValue2");
  assert.equal(keyFrom("2nd phone", used), "f2ndPhone");
  assert.equal(singularOf("Companies"), "Company");
  assert.equal(singularOf("Leads"), "Lead");
  assert.equal(singularOf("Business"), "Business");
  assert.equal(moduleNameFrom("my_leads-2026.csv"), "My leads");
});

test("inferSheet guesses field types, title and pipeline", () => {
  const header = ["Email", "Full name", "Phone", "Stage", "Deal value", "Signed up", "VIP", "Website", "Notes"];
  const rows = [
    ["a@x.io", "Ann Lee", "+91 98765 43210", "New", "₹1,200", "14/03/2026", "yes", "www.ann.io", "Met at expo"],
    ["b@x.io", "Bob Roy", "98765 43211", "Won", "₹900", "15/03/2026", "no", "https://bob.io", ""],
    ["c@x.io", "Cy Dee", "(020) 555-0100", "New", "₹50", "16/03/2026", "", "cy.com", "Call back"],
    ["d@x.io", "Di Ek", "020 555 0101", "Lost", "₹0", "17/03/2026", "y", "", ""],
  ];
  const { module, columns } = inferSheet("Leads.csv", header, rows);
  const t = Object.fromEntries(module.fields.map((x) => [x.label, x.type]));
  assert.equal(module.fields[0].label, "Full name", "the name column becomes the title");
  assert.deepEqual(t, { "Full name": "text", Email: "email", Phone: "phone", Stage: "select", "Deal value": "currency", "Signed up": "date", VIP: "checkbox", Website: "text", Notes: "longtext" });
  assert.equal(module.pipelineField, "stage");
  assert.equal(module.valueField, "dealValue");
  assert.equal(module.name, "Leads");
  assert.equal(module.singular, "Lead");
  const input = rowInput(columns, rows[0]);
  assert.equal(input.dealValue, "1200");
  assert.equal(input.signedUp, "2026-03-14");
  assert.equal(input.vip, "on");
  assert.equal(input.fullName, "Ann Lee");
  assert.equal(rowInput(columns, rows[1]).vip, undefined);
});

test("inferSheet keeps unclear columns as text and skips blank or repeated headers", () => {
  const { module } = inferSheet("x.csv", ["Name", "", "Name", "Code"], [["A", "1", "x", "AB-1"], ["B", "2", "y", "1234"]]);
  assert.deepEqual(module.fields.map((x) => `${x.label}:${x.type}`), ["Name:text", "Code:text"]);
});

test("sameSchema ignores ids, property order and defaults, but not real changes", () => {
  const a: CrmSchema = { modules: [mod("deals", [f("name", "text"), f("notes", "longtext", { showInTable: false })])] };
  const b: CrmSchema = { modules: [{ fields: [{ type: "text", label: "Name", key: "name", id: "x1", showInTable: true, required: false }, { label: "Notes", key: "notes", type: "longtext", id: "x2", showInTable: false, visibleTo: "everyone" }], key: "deals", name: "Deals", singular: "deals", icon: "Users", id: "other" }] };
  assert.equal(sameSchema(a, b), true);
  const c = structuredClone(b); c.modules[0].fields[0].required = true;
  assert.equal(sameSchema(a, c), false);
  const d = structuredClone(b); d.modules[0].fields.push(f("gst", "text"));
  assert.equal(sameSchema(a, d), false);
});
