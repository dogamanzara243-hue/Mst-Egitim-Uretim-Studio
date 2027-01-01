import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAdminRole, canAccessAdminCenter, getAdminRoleLabel } from "../admin-access.mjs";

test("only administrator role can access the administration center", () => {
  assert.equal(canAccessAdminCenter("admin"), true);
  assert.equal(canAccessAdminCenter("content_creator"), false);
  assert.equal(canAccessAdminCenter("viewer"), false);
  assert.equal(canAccessAdminCenter(null), false);
});

test("legacy roles map to the three supported user-facing roles", () => {
  assert.equal(normalizeAdminRole("admin"), "admin");
  assert.equal(normalizeAdminRole("content_creator"), "instructor");
  assert.equal(normalizeAdminRole("reviewer"), "user");
  assert.equal(normalizeAdminRole("viewer"), "user");
  assert.equal(normalizeAdminRole("unknown"), "user");
});

test("role labels are clear and localized", () => {
  assert.equal(getAdminRoleLabel("admin"), "Yönetici");
  assert.equal(getAdminRoleLabel("instructor"), "Eğitmen");
  assert.equal(getAdminRoleLabel("user"), "Kullanıcı");
});
