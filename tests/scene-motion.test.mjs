import test from "node:test";
import assert from "node:assert/strict";
import { getKenBurnsTransform, getTransitionProgress } from "../scene-motion.mjs";

test("Ken Burns movement stays subtle and grows smoothly over a scene", () => {
  const start = getKenBurnsTransform(0, 0);
  const middle = getKenBurnsTransform(0.5, 0);
  const end = getKenBurnsTransform(1, 0);
  assert.equal(start.scale, 1);
  assert.ok(middle.scale > start.scale && middle.scale < end.scale);
  assert.ok(end.scale <= 1.1);
  assert.notEqual(start.offsetX, end.offsetX);
});

test("scene motion is deterministic and alternates direction by scene", () => {
  assert.deepEqual(getKenBurnsTransform(0.4, 2), getKenBurnsTransform(0.4, 2));
  assert.notEqual(getKenBurnsTransform(0.4, 0).offsetX, getKenBurnsTransform(0.4, 1).offsetX);
});

test("transition progress eases from zero to one within the fade window", () => {
  assert.equal(getTransitionProgress(0, 0), 0);
  assert.equal(getTransitionProgress(0.225, 0), 0.5);
  assert.equal(getTransitionProgress(0.45, 0), 1);
  assert.equal(getTransitionProgress(1, 0), 1);
});

test("transition progress clamps times before a scene starts", () => {
  assert.equal(getTransitionProgress(-1, 0), 0);
});
