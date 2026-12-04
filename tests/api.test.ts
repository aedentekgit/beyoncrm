import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { hashKey, keyFromHeader, newApiKey, overLimit, signBody, webhookUrlProblem } from "../src/lib/api-core.ts";

// API keys and webhooks (src/lib/api-core.ts). Run: npm test

test("keys are random, prefixed and stored only as a hash", () => {
  const a = newApiKey(), b = newApiKey();
  assert.notEqual(a, b);
  assert.match(a, /^bcrm_[\w-]{32}$/);
  assert.equal(hashKey(a).length, 64);
  assert.equal(keyFromHeader(`Bearer ${a}`), a);
  assert.equal(keyFromHeader(a), a);
  assert.equal(keyFromHeader("Bearer sk_live_nope"), null);
  assert.equal(keyFromHeader(null), null);
});

test("webhook signatures are HMAC-SHA256 of the raw body", () => {
  const body = '{"event":"ping"}';
  assert.equal(signBody("whsec_x", body), `sha256=${crypto.createHmac("sha256", "whsec_x").update(body).digest("hex")}`);
});

test("webhooks only go to public https URLs", () => {
  assert.equal(webhookUrlProblem("https://hooks.example.com/crm"), null);
  for (const bad of ["http://example.com", "https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.5", "https://192.168.1.2", "https://172.20.0.1", "https://169.254.169.254/latest", "https://[::1]/", "https://u:p@example.com", "nope"]) {
    assert.ok(webhookUrlProblem(bad), bad);
  }
});

test("rate limit: a fixed window per minute", () => {
  const t = new Map();
  for (let i = 0; i < 3; i++) assert.equal(overLimit(t, "k", 3, 1000), false);
  assert.equal(overLimit(t, "k", 3, 1000), true);
  assert.equal(overLimit(t, "k", 3, 61_001), false);
});
