import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidCronAuthorization } from "./cron-auth.ts";

const SECRET = "test-cron-secret";

test("accepts valid cron authorization", () => {
  assert.equal(
    isValidCronAuthorization("Bearer " + SECRET, SECRET),
    true
  );
});

test("rejects missing authorization header", () => {
  assert.equal(
    isValidCronAuthorization(null, SECRET),
    false
  );
});

test("rejects incorrect secret", () => {
  assert.equal(
    isValidCronAuthorization("Bearer incorrect-secret", SECRET),
    false
  );
});

test("rejects missing secret configuration", () => {
  assert.equal(
    isValidCronAuthorization("Bearer " + SECRET, undefined),
    false
  );
});

test("rejects Bearer undefined bypass attempt", () => {
  assert.equal(
    isValidCronAuthorization("Bearer undefined", undefined),
    false
  );
});

test("rejects empty secret configuration", () => {
  assert.equal(
    isValidCronAuthorization("Bearer ", ""),
    false
  );
});

test("rejects whitespace-only secret configuration", () => {
  assert.equal(
    isValidCronAuthorization("Bearer    ", "   "),
    false
  );
});

test("rejects unsupported authorization scheme", () => {
  assert.equal(
    isValidCronAuthorization("Basic " + SECRET, SECRET),
    false
  );
});

test("rejects secret without Bearer prefix", () => {
  assert.equal(
    isValidCronAuthorization(SECRET, SECRET),
    false
  );
});

test("rejects same-length incorrect secret", () => {
  assert.equal(
    isValidCronAuthorization("Bearer test-cron-secrex", SECRET),
    false
  );
});