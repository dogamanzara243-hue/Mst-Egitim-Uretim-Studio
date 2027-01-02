import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("keyboard users receive a visible focus indicator on interactive controls", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /outline-offset:\s*3px/);
});

test("reduced-motion preference disables nonessential page motion", () => {
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /scroll-behavior:\s*auto\s*!important/);
  assert.match(css, /transition-duration:\s*\.01ms\s*!important/);
});
