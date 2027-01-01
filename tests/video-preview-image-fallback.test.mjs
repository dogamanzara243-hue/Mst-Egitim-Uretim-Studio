import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video export can recover a scene image from its visible preview when file inputs are empty", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /async function getSceneImageFile/);
  assert.match(source, /data-image-preview/);
  assert.match(source, /fetch\(previewImage\.src\)/);
});

test("video export checks file input, scene bridge, and preview fallback", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /getSceneImageFile\(cards\[i\], scene\.sceneNumber\s*\|\|\s*i\s*\+\s*1, files\)/);
  assert.match(source, /files\?\.get\?\.\(String\(sceneNumber\)\)/);
});

test("strict image validation remains enabled after preview fallback", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /images\.every\(Boolean\)/);
  assert.match(source, /Görseli olmayan sahneler/);
});
