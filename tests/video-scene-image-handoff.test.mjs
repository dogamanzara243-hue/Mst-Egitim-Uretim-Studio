import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video export waits for archived scene images before reading selected files", async () => {
  const visuals = await readFile(new URL("../scene-visuals.js", import.meta.url), "utf8");
  const renderer = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(visuals, /let restorePromise = Promise\.resolve\(\)/);
  assert.match(visuals, /await restorePromise/);
  assert.match(renderer, /await \(window\.MSTSceneVisuals\?\.getFiles\?\.\(\)/);
});

test("video export has a browser image decode fallback when createImageBitmap is unavailable", async () => {
  const renderer = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(renderer, /typeof createImageBitmap === "function"/);
  assert.match(renderer, /await image\.decode\(\)/);
});

test("video export reports how many scene images were loaded", async () => {
  const renderer = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(renderer, /imageCount = images\.filter\(Boolean\)\.length/);
  assert.match(renderer, /Sahne görselleri doğrulandı/);
});


test("video export falls back to the already-visible scene preview when file decoding fails on mobile", async () => {
  const renderer = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(renderer, /async function decodeSceneImageWithPreviewFallback/);
  assert.match(renderer, /catch \(fileError\)/);
  assert.match(renderer, /card\.querySelector\("\[data-image-preview\] img, \.scene-image-preview img"\)/);
  assert.match(renderer, /return preview;/);
  assert.match(renderer, /decodeSceneImageWithPreviewFallback\(cards\[i\], file, scene\.sceneNumber\)/);
});
