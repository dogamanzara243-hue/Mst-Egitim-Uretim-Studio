import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("admin ad manager exposes CRUD form and public ad placement", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="adminAdForm"/);
  assert.match(html, /id="adminAdsList"/);
  assert.match(html, /data-ad-page="home"/);\n  assert.match(html, /data-ad-page="studio"/);\n  assert.match(html, /data-ad-page="presentation"/);\n  assert.match(html, /data-ad-page="designStudio"/);\n  assert.match(html, /data-ad-page="designWorkshop"/);\n  assert.match(html, /data-ad-page="announcements"/);\n  assert.match(html, /data-ad-page="about"/);\n  assert.match(html, /data-ad-page="contact"/);\n  assert.match(html, /name="adminAdPlacement"/);
  assert.match(html, /id="adminAdImageUrl"/);
  assert.match(html, /id="adminAdTargetUrl"/);
});

test("ad management is connected to Supabase and guarded by the admin role", async () => {
  const auth = await readFile(new URL("../auth.js", import.meta.url), "utf8");
  assert.match(auth, /from\(["']studio_ads["']\)/);
  assert.match(auth, /normalizeAdPayload/);
  assert.match(auth, /canAccessAdminCenter\(profile\.role\)/);
  assert.match(auth, /loadPublicAds\(\)/);
});
