import test from "node:test";
import assert from "node:assert/strict";
import { filterAdminUsers, getAdminUserSummary } from "../admin-users.mjs";

const users = [
  { user_id: "1", display_name: "Ayşe Demir", role: "admin" },
  { user_id: "2", display_name: "Mehmet Kaya", role: "content_creator" },
  { user_id: "3", display_name: "Zeynep Yılmaz", role: "viewer" }
];

test("admin user directory filters by name and normalized role", () => {
  assert.deepEqual(filterAdminUsers(users, { query: "mehmet", role: "all" }).map(x => x.user_id), ["2"]);
  assert.deepEqual(filterAdminUsers(users, { query: "", role: "instructor" }).map(x => x.user_id), ["2"]);
  assert.deepEqual(filterAdminUsers(users, { query: "", role: "user" }).map(x => x.user_id), ["3"]);
});

test("admin user directory search matches user id and is case insensitive", () => {
  assert.deepEqual(filterAdminUsers(users, { query: "ZeyNEP", role: "all" }).map(x => x.user_id), ["3"]);
  assert.deepEqual(filterAdminUsers(users, { query: "2", role: "all" }).map(x => x.user_id), ["2"]);
});

test("admin user summary counts the three supported roles", () => {
  assert.deepEqual(getAdminUserSummary(users), { total: 3, admins: 1, instructors: 1, users: 1 });
});
