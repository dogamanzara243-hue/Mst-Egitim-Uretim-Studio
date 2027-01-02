import test from "node:test";
import assert from "node:assert/strict";
import { normalizeMusicVolume, getTransitionFrame } from "../video-effects.mjs";

test("background music volume is clamped and defaults to a quiet level", () => {
  assert.equal(normalizeMusicVolume(undefined), 0.18);
  assert.equal(normalizeMusicVolume(0.35), 0.35);
  assert.equal(normalizeMusicVolume(-1), 0);
  assert.equal(normalizeMusicVolume(2), 1);
});

test("scene transition frame supports fade and cut", () => {
  assert.deepEqual(getTransitionFrame("fade", 0.5), { alpha: 0.5, offsetX: 0, scale: 1 });
  assert.deepEqual(getTransitionFrame("cut", 0.2), { alpha: 1, offsetX: 0, scale: 1 });
});

test("slide and zoom transitions move smoothly and clamp progress", () => {
  assert.deepEqual(getTransitionFrame("slide-left", 0), { alpha: 1, offsetX: 1, scale: 1 });
  assert.deepEqual(getTransitionFrame("slide-left", 1), { alpha: 1, offsetX: 0, scale: 1 });
  assert.equal(getTransitionFrame("zoom", 0).scale, 1.08);
  assert.equal(getTransitionFrame("zoom", 1).scale, 1);
  assert.equal(getTransitionFrame("unknown", 0.5).alpha, 0.5);
});

test("all supported transition types return bounded animation values", () => {
  for (const type of ["fade", "cut", "slide-left", "slide-right", "zoom"]) {
    const frame = getTransitionFrame(type, 0.4);
    assert.ok(frame.alpha >= 0 && frame.alpha <= 1);
    assert.ok(frame.scale >= 1 && frame.scale <= 1.08);
    assert.ok(Math.abs(frame.offsetX) <= 1);
  }
});
