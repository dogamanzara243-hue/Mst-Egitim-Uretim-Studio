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
    "adminUsersBody",
    "adminAnnouncementsTitle",
    "adminAnnouncementForm",
    "adminAnnouncementTitle",
    "adminAnnouncementBody",
    "adminAnnouncementCategory",
    "adminAnnouncementStatus",
    "adminAnnouncementsList",
    "publicAnnouncementsList"
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'), "missing admin user directory element: " + id);
  }
});

test("announcement management is wired to the protected Supabase table", async () => {
  const auth = await readFile(new URL("../auth.js", import.meta.url), "utf8");
  assert.match(auth, /from\("studio_announcements"\)/);
  assert.match(auth, /created_by: session\.user\.id/);
  assert.match(auth, /canAccessAdminCenter\(profile\.role\)/);
  assert.match(auth, /loadPublicAnnouncements\(\)/);
});
