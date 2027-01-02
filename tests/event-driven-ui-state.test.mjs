import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("wizard progress reacts to audio lifecycle events instead of polling", async () => {
  const source = await read("../wizard.js");
  assert.match(source, /addEventListener\(["']mst:audio-ready["']/);
  assert.match(source, /addEventListener\(["']mst:audio-cleared["']/);
  assert.doesNotMatch(source, /setInterval\s*\(/);
});

test("video render availability reacts to audio and scene changes without polling", async () => {
  const source = await read("../video-render.js");
  assert.match(source, /addEventListener\(["']mst:audio-ready["']/);
  assert.match(source, /addEventListener\(["']mst:audio-cleared["']/);
  assert.match(source, /new MutationObserver\(updateAvailability\)/);
  assert.doesNotMatch(source, /setInterval\s*\(/);
});
