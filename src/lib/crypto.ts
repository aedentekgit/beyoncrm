import crypto from "node:crypto";

/**
 * Secrets and field encryption. Server only.
 * BEYONCRM_MASTER_KEY must be a long random string in production (openssl rand -base64 48).
 */
function master(): Buffer {
  const k = process.env.BEYONCRM_MASTER_KEY;
  if (!k) {
    if (process.env.NODE_ENV === "production") throw new Error("BEYONCRM_MASTER_KEY is not set");
    return Buffer.from("dev-only-master-key-change-me-dev-only-master-key");
  }
  return Buffer.from(k);
}

// Derived keys are deterministic, so cache them: sign/unsign runs on every request and
// decryptField on every sensitive cell in a list.
const derived = new Map<string, Buffer>();

function derive(purpose: string, length = 32): Buffer {
  const k = `${purpose}:${length}`;
  let key = derived.get(k);
  if (!key) {
    key = Buffer.from(crypto.hkdfSync("sha256", master(), Buffer.from("beyoncrm"), Buffer.from(purpose), length));
    derived.set(k, key);
  }
  return key;
}

// ---- Passwords (scrypt) -------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, "base64"), expected.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(expected, actual);
}

// ---- Signed tokens ------------------------------------------------------------
export function sign(value: string): string {
  const mac = crypto.createHmac("sha256", derive("session")).update(value).digest("base64url");
  return `${value}.${mac}`;
}

export function unsign(signed: string | undefined): string | null {
  if (!signed) return null;
  const i = signed.lastIndexOf(".");
  if (i < 1) return null;
  const value = signed.slice(0, i);
  const a = Buffer.from(sign(value));
  const b = Buffer.from(signed);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? value : null;
}

// ---- Field encryption (AES-256-GCM, key per CRM) -------------------------------
const PREFIX = "enc:v1:";

export function encryptField(crmId: string, plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", derive(`field:${crmId}`), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

export function decryptField(crmId: string, value: unknown): string {
  if (typeof value !== "string" || !value.startsWith(PREFIX)) return value == null ? "" : String(value);
  try {
    const raw = Buffer.from(value.slice(PREFIX.length), "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", derive(`field:${crmId}`), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return "[unreadable]";
  }
}

export const isEncrypted = (v: unknown) => typeof v === "string" && v.startsWith(PREFIX);

export function mask(value: string): string {
  if (!value) return "";
  const tail = value.replace(/\s/g, "").slice(-4);
  return `•••• ${tail}`;
}

// ---- TOTP (RFC 6238) ------------------------------------------------------------
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}

function b32decode(s: string): Buffer {
  let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase()) {
    const v = B32.indexOf(c);
    if (v < 0) continue;
    bits += v.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret: string, at = Date.now(), step = 30): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / step)));
  const h = crypto.createHmac("sha1", b32decode(secret)).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
  return code;
}

export function verifyTotp(secret: string, code: string): boolean {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  return [-1, 0, 1].some((w) => crypto.timingSafeEqual(Buffer.from(totp(secret, Date.now() + w * 30_000)), Buffer.from(c)));
}

export function randomToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString("base64url");
}

/** HMAC-SHA256 with a key derived from the master key for one purpose (e.g. "admin-session"). */
export function hmac(purpose: string, value: string) {
  return crypto.createHmac("sha256", derive(purpose)).update(value).digest("base64url");
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Checks a password against "scrypt:<salt>:<hash>" (base64url). This form has no "$", so it can
 * sit in a .env file without being mangled by variable expansion. Made by scripts/admin-setup.mjs.
 */
export function verifyEnvPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = crypto.scryptSync(password, Buffer.from(salt, "base64url"), expected.length, { N: 16384, r: 8, p: 1 });
  return expected.length > 0 && crypto.timingSafeEqual(expected, actual);
}

export function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
