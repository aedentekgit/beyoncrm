import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

// Standalone checks of the security primitives (mirrors src/lib/crypto.ts and src/lib/crm.ts).
// Run: npm test

test("TOTP matches RFC 6238 SHA-1 test vector", () => {
  // RFC 6238 Appendix B: secret "12345678901234567890", T=59s -> 94287082 (8 digits) -> 287082 (6 digits)
  const key = Buffer.from("12345678901234567890");
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(59 / 30)));
  const h = crypto.createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
  assert.equal(code, "287082");
});

test("AES-256-GCM round trip and tamper detection", () => {
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update("+91 98765 43210"), c.final()]);
  const tag = c.getAuthTag();
  const d = crypto.createDecipheriv("aes-256-gcm", key, iv);
  d.setAuthTag(tag);
  assert.equal(Buffer.concat([d.update(data), d.final()]).toString(), "+91 98765 43210");
  data[0] ^= 1;
  const d2 = crypto.createDecipheriv("aes-256-gcm", key, iv);
  d2.setAuthTag(tag);
  assert.throws(() => Buffer.concat([d2.update(data), d2.final()]));
});
