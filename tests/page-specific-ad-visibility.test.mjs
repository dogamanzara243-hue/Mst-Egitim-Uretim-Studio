import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getAdPlacementForPage } from "../site-navigation-pages.mjs";

test("maps standalone design routes to their advertisement placement keys", () => {
  assert.equal(getAdPlacementForPage("design"), "designStudio");
  assert.equal(getAdPlacementForPage("workshop"), "designWorkshop");
});

test("keeps regular page advertisement placement keys aligned with navigation routes", () => {
  for (const page of ["home", "studio", "presentation", "announcements", "about", "contact"]) {
    assert.equal(getAdPlacementForPage(page), page);
  }
});

test("unknown routes do not accidentally expose a page-specific advertisement", () => {
  assert.equal(getAdPlacementForPage("admin"), null);
  assert.equal(getAdPlacementForPage("missing"), null);
});

test("navigation toggles each ad slot to match only the active page", async () => {
  const source = await readFile(new URL("../site-navigation.js", import.meta.url), "utf8");
  assert.match(source, /querySelectorAll\(["']\.page-ad-slot\[data-ad-page\]["']\)/);
  assert.match(source, /slot\.hidden\s*=\s*slot\.dataset\.adPage\s*!==\s*adPlacement/);
});

test("profile and admin views hide page-specific advertisements and return to home placement", async () => {
  const source = await readFile(new URL("../auth.js", import.meta.url), "utf8");
  assert.match(source, /function setAdPlacement\(placement\)/);
  assert.match(source, /setAdPlacement\(null\)/);
  assert.match(source, /setAdPlacement\(["']home["']\)/);
});

test("resetting an announcement form does not alter advertisement placement selections", async () => {
  const source = await readFile(new URL("../auth.js", import.meta.url), "utf8");
  const resetBlock = source.match(/const resetAnnouncementForm = \(\) => \{([\s\S]*?)\n  \};/)?.[1] || "";
  assert.doesNotMatch(resetBlock, /adminAdPlacement/);
});
