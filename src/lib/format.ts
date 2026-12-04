/**
 * Currency and date formatting. Works on the server and in the browser (no server-only imports).
 * A CRM picks its currency, date format and time zone (Settings › General); each person can pick
 * their own date format and time zone for the dashboard (Settings › Preferences).
 */

export const CURRENCIES = [
  { code: "INR", label: "Indian rupee (₹)", locale: "en-IN" },
  { code: "USD", label: "US dollar ($)", locale: "en-US" },
  { code: "EUR", label: "Euro (€)", locale: "en-IE" },
  { code: "GBP", label: "British pound (£)", locale: "en-GB" },
  { code: "AED", label: "UAE dirham (AED)", locale: "en-AE" },
  { code: "SGD", label: "Singapore dollar (S$)", locale: "en-SG" },
  { code: "AUD", label: "Australian dollar (A$)", locale: "en-AU" },
  { code: "CAD", label: "Canadian dollar (C$)", locale: "en-CA" },
] as const;
export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export const DATE_FORMATS = [
  { id: "dmy", label: "31/12/2026 (day first)" },
  { id: "mdy", label: "12/31/2026 (month first)" },
  { id: "ymd", label: "2026-12-31 (ISO)" },
  { id: "long", label: "31 Dec 2026" },
] as const;
export type DateFormat = (typeof DATE_FORMATS)[number]["id"];

export const TIME_ZONES = [
  "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney",
  "Europe/London", "Europe/Berlin", "Europe/Paris", "Africa/Johannesburg",
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Sao_Paulo", "UTC",
];

export interface Locale { currency: CurrencyCode; dateFormat: DateFormat; timeZone: string }

/** What existing CRMs and accounts used before these settings existed, so nothing changes until someone picks. */
export const DEFAULT_LOCALE: Locale = { currency: "USD", dateFormat: "long", timeZone: "UTC" };

export const isCurrency = (c: unknown): c is CurrencyCode => CURRENCIES.some((x) => x.code === c);
export const isDateFormat = (d: unknown): d is DateFormat => DATE_FORMATS.some((x) => x.id === d);
const zoneOk = new Map<string, boolean>();
export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz) return false;
  let ok = zoneOk.get(tz);
  if (ok === undefined) {
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); ok = true; } catch { ok = false; }
    zoneOk.set(tz, ok);
  }
  return ok;
}

// Building an Intl formatter is far slower than using one, and a table formats every cell,
// so formatters are made once per combination of options and reused.
const formatters = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
function cached<T extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, make: () => T): T {
  let f = formatters.get(key) as T | undefined;
  if (!f) { f = make(); formatters.set(key, f); }
  return f;
}

/** 120000 -> "₹1,20,000" (INR uses lakh grouping), "$120,000", "€120,000"… No decimals for whole amounts. */
export function formatMoney(n: number, currency: CurrencyCode = "USD") {
  const c = CURRENCIES.find((x) => x.code === currency) ?? CURRENCIES[1];
  const whole = Number.isInteger(n);
  return cached(`money|${c.code}|${whole}`, () => new Intl.NumberFormat(c.locale, {
    style: "currency", currency: c.code, maximumFractionDigits: whole ? 0 : 2, minimumFractionDigits: whole ? 0 : 2,
  })).format(n);
}

function parts(d: Date, timeZone: string) {
  const p = Object.fromEntries(cached(`parts|${timeZone}`, () => new Intl.DateTimeFormat("en-GB", { timeZone, day: "2-digit", month: "2-digit", year: "numeric" }))
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { d: p.day, m: p.month, y: p.year };
}

function format(d: Date, fmt: DateFormat, timeZone: string) {
  if (fmt === "long") return cached(`long|${timeZone}`, () => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone })).format(d);
  const { d: dd, m: mm, y } = parts(d, timeZone);
  return fmt === "dmy" ? `${dd}/${mm}/${y}` : fmt === "mdy" ? `${mm}/${dd}/${y}` : `${y}-${mm}-${dd}`;
}

/**
 * A calendar date stored as YYYY-MM-DD (a Date field, a task due date). It has no time, so no
 * time-zone shift is applied: 2026-03-09 is the 9th everywhere.
 */
export function formatDay(ymd: string, fmt: DateFormat = "long") {
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? ymd : format(d, fmt, "UTC");
}

/** Short form for chips like "Due 20 Nov" (day and month only). */
export function formatDayShort(ymd: string, fmt: DateFormat = "long") {
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return ymd;
  if (fmt === "long") return cached("short|UTC", () => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })).format(d);
  const { d: dd, m: mm } = parts(d, "UTC");
  return fmt === "mdy" ? `${mm}/${dd}` : fmt === "ymd" ? `${mm}-${dd}` : `${dd}/${mm}`;
}

/** A moment in time (createdAt, an audit event) shown as a date in the reader's time zone. */
export function formatDate(iso: string, loc: Pick<Locale, "dateFormat" | "timeZone">) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : format(d, loc.dateFormat, safeTz(loc.timeZone));
}

/** A moment in time with the time of day, e.g. "31/12/2026, 14:05". */
export function formatDateTime(iso: string, loc: Pick<Locale, "dateFormat" | "timeZone">) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const tz = safeTz(loc.timeZone);
  const time = cached(`time|${tz}`, () => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz })).format(d);
  return `${format(d, loc.dateFormat, tz)}, ${time}`;
}

/** Today's date (YYYY-MM-DD) in a time zone, for "overdue" checks. */
export function todayIn(timeZone: string) {
  const { d, m, y } = parts(new Date(), safeTz(timeZone));
  return `${y}-${m}-${d}`;
}

const safeTz = (tz: string) => (isTimeZone(tz) ? tz : "UTC");
