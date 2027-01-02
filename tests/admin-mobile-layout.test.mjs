import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");

test("admin mobile layout keeps touch controls comfortably usable", () => {
  assert.match(css, /@media\(max-width:640px\)\s*\{[\s\S]*?\.admin-user-actions button\{min-height:44px\}/);
  assert.match(css, /\.admin-user-filters input,[\s\S]*?\.admin-user-filters select\{min-height:44px;font-size:16px\}/);
  assert.match(css, /\.admin-ad-placement-options label\{min-height:44px\}/);
});

test("admin mobile forms and table remain usable on narrow screens", () => {
  assert.match(css, /\.admin-table-wrap\{overscroll-behavior-x:contain\}/);
  assert.match(css, /\.admin-panel-head\{align-items:stretch;flex-direction:column\}/);
  assert.match(css, /@media\(max-width:380px\)/);
});
