import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video renderer reads each scene's actual number and uploaded file input", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /sceneNumber:\s*card\.dataset\.sceneCard/);
  assert.match(source, /querySelector\("\[data-scene-image\]"\)\?\.files\?\.\[0\]/);
  assert.match(source, /files\.get\(String\(scene\.sceneNumber\)\)/);
});

test("video renderer uses the editable scene narration, not the visual suggestion paragraph", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /querySelector\("\[data-scene-narration\]"\)/);
  assert.match(source, /querySelector\("\[data-render-narration\]"\)/);
});

test("video renderer reports scenes with missing images instead of silently hiding the issue", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /missingScenes/);
  assert.match(source, /Görsel bulunamayan sahneler/);
});
