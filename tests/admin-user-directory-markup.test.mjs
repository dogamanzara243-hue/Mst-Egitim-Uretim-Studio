import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("admin page contains the controls required by the user directory", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const id of [
    "adminUsersTitle",
    "refreshAdminUsers",
    "exportAdminUsers",
    "adminTotalUsers",
    "adminCountAdmins",
    "adminCountInstructors",
    "adminCountUsers",
    "adminUsersStatus",
    "adminUserSummary",
    "adminUserSearch",
    "adminUserRoleFilter",
    "adminUsersBody"
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'), "missing admin user directory element: " + id);
  }
});
