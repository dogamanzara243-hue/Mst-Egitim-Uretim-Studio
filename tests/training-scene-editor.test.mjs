import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("training scene editor exposes per-scene duration and transition controls", async () => {
  const source = await readFile(new URL("../training-scene-editor.js", import.meta.url), "utf8");
  assert.match(source, /data-training-duration/);
  assert.match(source, /data-training-transition/);
  assert.match(source, /mst:scenes-ready/);
});

test("training video renderer reads each scene transition setting", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /transition:\s*card\.querySelector\("\[data-training-transition\]"\)/);
});
