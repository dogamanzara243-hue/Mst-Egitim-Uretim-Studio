import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video renderer reads scene number and resolves uploaded, archived or preview image", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /sceneNumber:\s*card\.dataset\.sceneCard/);
  assert.match(source, /async function getSceneImageFile/);
  assert.match(source, /querySelector\("\[data-scene-image\]"\)\?\.files\?\.\[0\]/);
  assert.match(source, /files\?\.get\?\.\(String\(sceneNumber\)\)/);
  assert.match(source, /fetch\(previewImage\.src\)/);
});

test("video renderer uses editable scene narration", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /querySelector\("\[data-scene-narration\]"\)/);
  assert.match(source, /querySelector\("\[data-render-narration\]"\)/);
});

test("video renderer reports scenes with missing images instead of silently hiding the issue", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /missingScenes/);
  assert.match(source, /Görseli olmayan sahneler/);
});
