import { test } from "node:test";
import assert from "node:assert/strict";
import { normDate, normHeader, parseCsv, toCsv } from "../src/lib/csv.ts";

// CSV import/export (src/lib/csv.ts). Run: npm test

test("parses quotes, escaped quotes, newlines in cells, CRLF and a BOM", () => {
  const rows = parseCsv('﻿Name,Notes,Value\r\n"Acme, Inc.","said ""hi""\nthen left",1200\r\nBeta,,\r\n\r\n');
  assert.deepEqual(rows, [
    ["Name", "Notes", "Value"],
    ["Acme, Inc.", 'said "hi"\nthen left', "1200"],
    ["Beta", "", ""],
  ]);
});

test("detects semicolon and tab separators from the header", () => {
  assert.deepEqual(parseCsv("a;b\n1;2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);
});

test("export round-trips and neutralises spreadsheet formulas", () => {
  const text = toCsv([["Name", "Formula", "Neg"], ['He said "ok", fine', "=HYPERLINK(1)", -5], ["@cmd", "+1+1", null]]);
  assert.ok(text.startsWith("﻿"));
  const back = parseCsv(text);
  assert.deepEqual(back[1], ['He said "ok", fine', "'=HYPERLINK(1)", "-5"]);
  assert.deepEqual(back[2], ["'@cmd", "'+1+1", ""]);
});

test("header matching ignores case, spaces and punctuation", () => {
  assert.equal(normHeader("  Deal Value (₹) "), normHeader("deal value ₹"));
  assert.equal(normHeader("E-mail"), "email");
});

test("dates accept ISO and day-first, reject impossible ones", () => {
  assert.equal(normDate("2026-03-09"), "2026-03-09");
  assert.equal(normDate("9/3/2026"), "2026-03-09");
  assert.equal(normDate("09.03.2026"), "2026-03-09");
  assert.equal(normDate("31/02/2026"), null);
  assert.equal(normDate("next tuesday"), null);
});
