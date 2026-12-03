import { test } from "node:test";
import assert from "node:assert/strict";
import { getUserRole, isAdmin } from "./roles.ts";

const ADMIN_EMAIL = "admin@example.com";

test("administrator receives admin role", () => {
  assert.equal(
    getUserRole({ email: ADMIN_EMAIL }, ADMIN_EMAIL),
    "admin"
  );
});

test("regular user receives user role", () => {
  assert.equal(
    getUserRole({ email: "user@example.com" }, ADMIN_EMAIL),
    "user"
  );
});

test("email comparison is case insensitive", () => {
  assert.equal(
    getUserRole({ email: "ADMIN@EXAMPLE.COM" }, ADMIN_EMAIL),
    "admin"
  );
});

test("email comparison ignores surrounding whitespace", () => {
  assert.equal(
    getUserRole({ email: " admin@example.com " }, ADMIN_EMAIL),
    "admin"
  );
});

test("missing user email does not grant admin role", () => {
  assert.equal(getUserRole({}, ADMIN_EMAIL), "user");
});

test("null email does not grant admin role", () => {
  assert.equal(
    getUserRole({ email: null }, ADMIN_EMAIL),
    "user"
  );
});

test("empty admin configuration denies admin role", () => {
  assert.equal(
    getUserRole({ email: ADMIN_EMAIL }, ""),
    "user"
  );
});

test("whitespace admin configuration denies admin role", () => {
  assert.equal(
    getUserRole({ email: ADMIN_EMAIL }, "   "),
    "user"
  );
});

test("anonymous user is not an administrator", () => {
  assert.equal(isAdmin(null), false);
});

test("undefined user is not an administrator", () => {
  assert.equal(isAdmin(undefined), false);
});