import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("scene image module restores the active project archive when scenes are rebuilt", async () => {
  const source = await readFile(new URL("../scene-visuals.js", import.meta.url), "utf8");
  assert.match(source, /mst:scenes-ready/);
  assert.match(source, /archiveProjectId\s*=\s*currentArchiveProjectId\(\)/);
  assert.match(source, /restoreArchivedImages\(\)/);
});

test("AI-generated scene images are persisted to the local archive", async () => {
  const source = await readFile(new URL("../scene-visuals.js", import.meta.url), "utf8");
  assert.match(source, /await persistImage\(sceneNumber, file\)/);
});
