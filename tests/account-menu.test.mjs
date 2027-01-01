import test from "node:test";
import assert from "node:assert/strict";
import { getAccountInitial, getAccountDisplayName } from "../account-menu.mjs";

test("account avatar uses the first visible character of the email", () => {
  assert.equal(getAccountInitial("person@example.com"), "P");
});

test("account avatar has a safe fallback when email is missing", () => {
  assert.equal(getAccountInitial(""), "U");
  assert.equal(getAccountInitial(null), "U");
});

test("account display name prefers a supplied full name and otherwise uses email", () => {
  assert.equal(getAccountDisplayName("person@example.com", "Ada Yılmaz"), "Ada Yılmaz");
  assert.equal(getAccountDisplayName("person@example.com", ""), "person@example.com");
});
