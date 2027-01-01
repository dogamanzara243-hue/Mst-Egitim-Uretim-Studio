import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("scene cards expose per-scene fade and cut transition controls", async () => {
  const source = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(source, /data-training-transition/);
  assert.match(source, /value="fade"/);
  assert.match(source, /value="cut"/);
});

test("video renderer reads the transition selected on each scene", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /data-training-transition/);
  assert.match(source, /scenes\[index\]\.transition==="cut"/);
});
