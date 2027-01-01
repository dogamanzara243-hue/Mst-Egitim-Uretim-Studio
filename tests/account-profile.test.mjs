import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDisplayName, getProfileDisplayName, getLoginErrorMessage, getSignupErrorMessage, buildProfileMetadata } from "../account-profile.mjs";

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
  assert.match(getSignupErrorMessage({ code: "user_already_exists" }), /daha önce hesap oluşturulmuş/i);
});

test("unknown signup errors retain their diagnostic message", () => {
  assert.equal(getSignupErrorMessage({ message: "signup disabled" }), "Kayıt hatası: signup disabled");
});

test("profile metadata trims optional fields and keeps the supplied profile values", () => {
  assert.deepEqual(buildProfileMetadata({
    displayName: " Ada Yılmaz ",
    phone: " 555 123 45 67 ",
    organization: " MST ",
    jobTitle: " Eğitmen ",
    bio: " Kısa açıklama "
  }), {
    full_name: "Ada Yılmaz",
    name: "Ada Yılmaz",
    phone: "555 123 45 67",
    organization: "MST",
    job_title: "Eğitmen",
    bio: "Kısa açıklama"
  });
});
