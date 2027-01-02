import test from "node:test";
import assert from "node:assert/strict";
import { getVisibleSections } from "../site-navigation-pages.mjs";

test("home shows the landing page inside the main content shell", () => {
  assert.deepEqual(getVisibleSections("home"), ["mainContent", "home", "welcome"]);
});

test("presentation opens independently from the main video studio", () => {
  assert.deepEqual(getVisibleSections("presentation"), ["mainContent", "presentation", "footer"]);
});

test("design studio opens as its own standalone page", () => {
  assert.deepEqual(getVisibleSections("design"), ["designStudio"]);
});

test("professional design workshop opens as its own standalone page", () => {
  assert.deepEqual(getVisibleSections("workshop"), ["designWorkshop"]);
});

test("each information page opens as a standalone section", () => {
  for (const page of ["announcements", "about", "contact"]) {
    assert.deepEqual(getVisibleSections(page), ["mainContent", page, "footer"]);
  }
});

test("unknown pages safely return to home", () => {
  assert.deepEqual(getVisibleSections("missing"), ["mainContent", "home", "welcome"]);
});
