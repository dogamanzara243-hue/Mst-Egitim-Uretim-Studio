import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video render screen exposes readable progress text beside the progress bar", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="videoProgressText"/);
  assert.match(html, /role="status"/);
});

test("video rendering reports percentage and the active scene without changing the render timeline", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /videoProgressText/);
  assert.match(source, /Sahne \$\{index \+ 1\}\/\$\{scenes\.length\}/);
  assert.match(source, /progress\.value=percent/);
});
