import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { verifyPaddleSignature } from "../src/lib/paddle-signature.ts";

// Paddle webhook signatures (src/lib/paddle-signature.ts). Run: npm test

const secret = "pdl_ntfset_test_secret";
const body = '{"event_type":"subscription.activated","data":{"id":"sub_1"}}';
const sign = (ts: number, raw = body, key = secret) => crypto.createHmac("sha256", key).update(`${ts}:${raw}`).digest("hex");
const now = 1_800_000_000;

test("accepts a correctly signed body", () => {
  assert.ok(verifyPaddleSignature(body, `ts=${now};h1=${sign(now)}`, secret, 300, now));
});

test("rejects a changed body, a wrong secret and a missing header", () => {
  assert.ok(!verifyPaddleSignature(body.replace("sub_1", "sub_2"), `ts=${now};h1=${sign(now)}`, secret, 300, now));
  assert.ok(!verifyPaddleSignature(body, `ts=${now};h1=${sign(now, body, "other")}`, secret, 300, now));
  assert.ok(!verifyPaddleSignature(body, null, secret, 300, now));
});

test("rejects old timestamps (replays)", () => {
  assert.ok(!verifyPaddleSignature(body, `ts=${now - 600};h1=${sign(now - 600)}`, secret, 300, now));
});

test("accepts any of several h1 values during secret rotation", () => {
  assert.ok(verifyPaddleSignature(body, `ts=${now};h1=${sign(now, body, "old")};h1=${sign(now)}`, secret, 300, now));
});
