import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("scene image preview adds rotate and crop controls", async () => {
  const source = await readFile(new URL("../scene-visuals.js", import.meta.url), "utf8");
  assert.match(source, /data-rotate-image="-90"/);
  assert.match(source, /data-rotate-image="90"/);
  assert.match(source, /data-crop-image/);
  assert.match(source, /data-reset-image/);
  assert.match(source, /await persistImage\(sceneNumber, file\)/);
});

test("crop editor offers landscape, portrait, square and original ratios", async () => {
  const source = await readFile(new URL("../scene-visuals.js", import.meta.url), "utf8");
  for (const ratio of ["16/9", "9/16", "1/1", "original"]) assert.ok(source.includes('value="' + ratio + '"'));
  assert.match(source, /data-crop-apply/);
  assert.match(source, /calculateCenteredCrop/);
  assert.match(source, /originalBlob/);
});

test("video image bridge initializes and restores the current project when scene-ready event was missed", async () => {
  const source = await readFile(new URL("../scene-visuals.js", import.meta.url), "utf8");
  assert.match(source, /if\s*\(!archiveProjectId\)\s*archiveProjectId\s*=\s*currentArchiveProjectId\(\)/);
  assert.match(source, /restorePromise\s*=\s*restoreArchivedImages\(\)/);
  assert.match(source, /await restorePromise/);
});
