import test from "node:test";
import assert from "node:assert/strict";
import { calculateCenteredCrop, normalizeRotation } from "../image-editing.mjs";

test("rotation is normalized to quarter turns", () => {
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(450), 90);
});

test("center crop fits the requested aspect ratio without exceeding source bounds", () => {
  assert.deepEqual(calculateCenteredCrop(1600, 900, 1, 1), { x: 350, y: 0, width: 900, height: 900 });
  assert.deepEqual(calculateCenteredCrop(1600, 900, 16 / 9, 1), { x: 0, y: 0, width: 1600, height: 900 });
});

test("zoom narrows the crop while preserving its aspect ratio and center", () => {
  const crop = calculateCenteredCrop(1600, 900, 16 / 9, 2);
  assert.deepEqual(crop, { x: 400, y: 225, width: 800, height: 450 });
});
