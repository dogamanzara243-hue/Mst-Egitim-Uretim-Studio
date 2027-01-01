import test from "node:test";
import assert from "node:assert/strict";
import { nextMenuState } from "../site-navigation-state.mjs";

test("opens a closed navigation drawer", () => {
  assert.equal(nextMenuState(false), true);
});

test("closes an open navigation drawer", () => {
  assert.equal(nextMenuState(true), false);
});
