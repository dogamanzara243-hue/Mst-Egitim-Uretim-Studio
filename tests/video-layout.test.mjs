import test from "node:test";
import assert from "node:assert/strict";
import { getImageFitRect, getSceneLayout } from "../video-layout.mjs";

test("contain preserves the full image without distortion", () => {
  const rect = getImageFitRect(600, 1200, 1000, 500, "contain");
  assert.equal(rect.width, 250);
  assert.equal(rect.height, 500);
  assert.equal(rect.x, 375);
  assert.equal(rect.y, 0);
});

test("cover fills the frame without distortion", () => {
  const rect = getImageFitRect(600, 1200, 1000, 500, "cover");
  assert.equal(rect.width, 1000);
  assert.equal(rect.height, 2000);
  assert.equal(rect.x, 0);
  assert.equal(rect.y, -750);
});

test("scene layout reserves a larger visual area and readable text panel in landscape and portrait", () => {
  const landscape = getSceneLayout(1280, 720);
  const portrait = getSceneLayout(720, 1280);
  assert.ok(landscape.imageHeight > 720 * 0.55);
  assert.ok(landscape.panelHeight >= 720 * 0.22);
  assert.ok(portrait.imageHeight > 1280 * 0.42);
  assert.ok(portrait.panelHeight >= 1280 * 0.2);
});
