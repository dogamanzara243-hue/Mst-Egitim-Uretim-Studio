import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDisplayName, getProfileDisplayName, getLoginErrorMessage, getSignupErrorMessage } from "../account-profile.mjs";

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

import { getLoginErrorMessage } from "../account-profile.mjs";

test("login error explains unconfirmed email", () => {
  assert.match(getLoginErrorMessage({ code: "email_not_confirmed" }), /doğrulanmamış/i);
});

test("login error identifies invalid credentials", () => {
  assert.match(getLoginErrorMessage({ code: "invalid_credentials" }), /şifre hatalı/i);
});

test("unknown login errors retain their diagnostic message", () => {
  assert.equal(getLoginErrorMessage({ message: "network unavailable" }), "Giriş hatası: network unavailable");
});


test("signup error explains an already registered email", () => {
  assert.match(getSignupErrorMessage({ code: "user_already_exists" }), /zaten kayıtlı/i);
});

test("unknown signup errors retain their diagnostic message", () => {
  assert.equal(getSignupErrorMessage({ message: "signup disabled" }), "Kayıt hatası: signup disabled");
});
