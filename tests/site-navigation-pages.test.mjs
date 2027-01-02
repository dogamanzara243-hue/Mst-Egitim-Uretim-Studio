import test from "node:test";
import assert from "node:assert/strict";
import { getVisibleSections } from "../site-navigation-pages.mjs";

test("home shows only the landing page sections", () => {
  assert.deepEqual(getVisibleSections("home"), ["home", "welcome"]);
});

test("presentation opens independently from the main video studio", () => {
  assert.deepEqual(getVisibleSections("presentation"), ["presentation", "footer"]);
});

test("design studio opens as its own standalone page", () => {
  assert.deepEqual(getVisibleSections("design"), ["designStudio"]);
});

test("each information page opens as a standalone section", () => {
  for (const page of ["announcements", "about", "contact"]) {
    assert.deepEqual(getVisibleSections(page), [page, "footer"]);
  }
});

test("unknown pages safely return to home", () => {
  assert.deepEqual(getVisibleSections("missing"), ["home", "welcome"]);
});
