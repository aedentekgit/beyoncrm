import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatDateTime, formatDay, formatDayShort, formatMoney, isTimeZone, todayIn } from "../src/lib/format.ts";

// Currency and date settings (src/lib/format.ts). Run: npm test

test("money uses each currency's own grouping and symbol", () => {
  assert.equal(formatMoney(1250000, "INR"), "₹12,50,000");
  assert.equal(formatMoney(1250000, "USD"), "$1,250,000");
  assert.equal(formatMoney(99.5, "USD"), "$99.50");
});

test("calendar dates never shift with the time zone", () => {
  assert.equal(formatDay("2026-03-09", "dmy"), "09/03/2026");
  assert.equal(formatDay("2026-03-09", "mdy"), "03/09/2026");
  assert.equal(formatDay("2026-03-09", "ymd"), "2026-03-09");
  assert.equal(formatDay("2026-03-09", "long"), "9 Mar 2026");
  assert.equal(formatDayShort("2026-11-20", "dmy"), "20/11");
});

test("moments are shown in the reader's time zone", () => {
  // 20:30 UTC on 9 March is already 10 March in India.
  assert.equal(formatDate("2026-03-09T20:30:00Z", { dateFormat: "dmy", timeZone: "Asia/Kolkata" }), "10/03/2026");
  assert.equal(formatDate("2026-03-09T20:30:00Z", { dateFormat: "dmy", timeZone: "America/New_York" }), "09/03/2026");
  assert.equal(formatDateTime("2026-03-09T20:30:00Z", { dateFormat: "ymd", timeZone: "Asia/Kolkata" }), "2026-03-10, 02:00");
});

test("time zones are validated", () => {
  assert.ok(isTimeZone("Asia/Kolkata"));
  assert.ok(!isTimeZone("Mars/Olympus"));
  assert.match(todayIn("Asia/Kolkata"), /^\d{4}-\d{2}-\d{2}$/);
});
