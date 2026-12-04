#!/usr/bin/env node
// Sets up (or changes) the product owner's admin sign-in for /admin/login.
// Run it in a terminal from the project folder:  npm run admin:setup
//
// It asks for an email and a password, sets up two-factor with your authenticator app, and writes
// to .env.local:
//   BEYONCRM_ADMIN_EMAIL, BEYONCRM_ADMIN_PASSWORD_HASH (scrypt, never the password),
//   BEYONCRM_ADMIN_TOTP_SECRET, BEYONCRM_ADMIN_TIMEZONE
// Running it again replaces them and signs out every admin session. Restart the server afterwards.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ENV = path.join(process.cwd(), ".env.local");
if (!fs.existsSync(path.join(process.cwd(), "package.json"))) {
  console.error("Run this from the BeyonCRM project folder.");
  process.exit(1);
}

// ---- prompts (password input is hidden) ----------------------------------------------------
// Lines are queued, so answers can be typed one by one or piped in all at once.
const tty = !!process.stdin.isTTY;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: tty });
let muted = false;
// While a password is being typed, don't echo the characters.
rl._writeToOutput = (s) => { if (!muted) rl.output.write(s); };
const lines = [];
const waiting = [];
rl.on("line", (l) => (waiting.length ? waiting.shift()(l) : lines.push(l)));
rl.on("close", () => { while (waiting.length) waiting.shift()(null); });
function nextLine() {
  return new Promise((resolve) => (lines.length ? resolve(lines.shift()) : waiting.push(resolve))).then((l) => {
    if (l === null) { console.log("\nCancelled. Nothing was changed."); process.exit(1); }
    return l;
  });
}
async function ask(q) {
  process.stdout.write(q);
  return (await nextLine()).trim();
}
async function askHidden(q) {
  process.stdout.write(q);
  muted = true;
  const a = await nextLine();
  muted = false;
  process.stdout.write("\n");
  return a;
}

// ---- crypto (same formats the app verifies) ----------------------------------------------------
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function newSecret() {
  let bits = "";
  for (const b of crypto.randomBytes(20)) bits += b.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}
function totp(secret, at) {
  let bits = "";
  for (const c of secret) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = crypto.createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}
const codeOk = (secret, code) => [-1, 0, 1].some((w) => totp(secret, Date.now() + w * 30000) === code.replace(/\s/g, ""));
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt:${salt.toString("base64url")}:${hash.toString("base64url")}`;
}

// ---- .env.local ----------------------------------------------------------------------------------
function writeEnv(values) {
  let text = fs.existsSync(ENV) ? fs.readFileSync(ENV, "utf8") : "";
  const keys = Object.keys(values);
  // Drop old values, the earlier email-list setting and our own comment line, then append fresh ones.
  text = text.split(/\r?\n/).filter((line) => {
    const k = line.split("=")[0].trim();
    return !keys.includes(k) && k !== "BEYONCRM_ADMIN_EMAILS" && !/^# (Platform admins|Admin sign-in)/.test(line.trim());
  }).join("\n").replace(/\n{3,}/g, "\n\n").trimEnd();
  text += `\n\n# Admin sign-in for /admin/login (written by npm run admin:setup). Never share these.\n`;
  for (const [k, v] of Object.entries(values)) if (v) text += `${k}=${v}\n`;
  fs.writeFileSync(ENV, text.replace(/^\n+/, ""), { mode: 0o600 });
}

// ---- main --------------------------------------------------------------------------------------------
console.log("\nBeyonCRM admin sign-in setup\n");
let email = "";
while (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) email = (await ask("Admin email: ")).toLowerCase();

let password = "";
for (;;) {
  password = await askHidden("Password (at least 12 characters, hidden): ");
  if (password.length < 12) { console.log("  Too short. Use at least 12 characters."); continue; }
  const again = await askHidden("Type it again: ");
  if (again !== password) { console.log("  They didn't match. Try again."); continue; }
  break;
}

let secret = "";
const want = ((await ask("Turn on two-factor with an authenticator app? (recommended) [Y/n]: ")) || "y").toLowerCase();
if (want.startsWith("y")) {
  secret = newSecret();
  const uri = `otpauth://totp/BeyonCRM%20Admin:${encodeURIComponent(email)}?secret=${secret}&issuer=BeyonCRM%20Admin`;
  console.log("\nScan this with Google Authenticator, Microsoft Authenticator, 1Password or Authy:\n");
  try {
    console.log(await require("qrcode").toString(uri, { type: "terminal", small: true }));
  } catch {
    console.log("(Couldn't draw the QR code here.)");
  }
  console.log(`Or type this key into the app: ${secret.match(/.{1,4}/g).join(" ")}\n`);
  for (;;) {
    const code = await ask("Enter the 6-digit code the app shows now: ");
    if (codeOk(secret, code)) break;
    console.log("  That code didn't match. Check the phone's clock is right and use the newest code.");
  }
}

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone.replace("Asia/Calcutta", "Asia/Kolkata");
writeEnv({
  BEYONCRM_ADMIN_EMAIL: email,
  BEYONCRM_ADMIN_PASSWORD_HASH: hashPassword(password),
  BEYONCRM_ADMIN_TOTP_SECRET: secret,
  BEYONCRM_ADMIN_TIMEZONE: tz,
});
rl.close();
console.log(`\nDone. Saved to .env.local (only a hash of the password is stored).`);
console.log(`Two-factor: ${secret ? "on" : "OFF (run this again to turn it on)"} · Time zone: ${tz}`);
console.log(`\nRestart the server (npm run fast), then sign in at /admin/login.\n`);
