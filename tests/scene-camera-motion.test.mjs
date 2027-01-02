import test from "node:test";
import assert from "node:assert/strict";
import { getKenBurnsTransform, normalizeCameraMotion } from "../scene-motion.mjs";

test("camera motion accepts only supported scene modes", () => {
  assert.equal(normalizeCameraMotion("zoom-in"), "zoom-in");
  assert.equal(normalizeCameraMotion("zoom-out"), "zoom-out");
  assert.equal(normalizeCameraMotion("pan"), "pan");
  assert.equal(normalizeCameraMotion("none"), "none");
  assert.equal(normalizeCameraMotion("unsafe"), "zoom-in");
});

test("camera motion modes produce stable transforms without changing legacy default", () => {
  const legacy = getKenBurnsTransform(0.5, 0);
  assert.deepEqual(getKenBurnsTransform(0.5, 0, "none"), { scale: 1, offsetX: 0, offsetY: 0 });
  assert.ok(getKenBurnsTransform(1, 0, "zoom-in").scale > getKenBurnsTransform(0, 0, "zoom-in").scale);
  assert.ok(getKenBurnsTransform(0, 0, "zoom-out").scale > getKenBurnsTransform(1, 0, "zoom-out").scale);
  assert.notEqual(getKenBurnsTransform(1, 0, "pan").offsetX, 0);
  assert.deepEqual(legacy, getKenBurnsTransform(0.5, 0));
});

test("camera motion transform remains bounded at scene endpoints", () => {
  for (const mode of ["zoom-in", "zoom-out", "pan", "none"]) {
    for (const progress of [0, 0.5, 1]) {
      const transform = getKenBurnsTransform(progress, 1, mode);
      assert.ok(transform.scale >= 1 && transform.scale <= 1.08);
      assert.ok(Math.abs(transform.offsetX) <= 0.04);
      assert.ok(Math.abs(transform.offsetY) <= 0.02);
    }
  }
});
