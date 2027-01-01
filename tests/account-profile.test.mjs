import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDisplayName, getProfileDisplayName } from "../account-profile.mjs";

test("display name is trimmed before saving", () => {
  assert.equal(normalizeDisplayName("  Ada Yılmaz  "), "Ada Yılmaz");
});

test("empty display names are rejected", () => {
  assert.throws(() => normalizeDisplayName("   "), /adınızı girin/i);
});

test("display names longer than 80 characters are rejected", () => {
  assert.throws(() => normalizeDisplayName("a".repeat(81)), /80 karakter/i);
});

test("profile display name falls back to email when unset", () => {
  assert.equal(getProfileDisplayName(null, "ada@example.com"), "ada@example.com");
  assert.equal(getProfileDisplayName(" Ada ", "ada@example.com"), "Ada");
});
