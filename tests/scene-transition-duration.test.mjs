import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeTransitionDuration } from "../scene-motion.mjs";

test("normalizes supported transition durations and rejects unsafe values", () => {
  assert.equal(normalizeTransitionDuration(0.25), 0.25);
  assert.equal(normalizeTransitionDuration(0.7), 0.7);
  assert.equal(normalizeTransitionDuration(9), 0.45);
  assert.equal(normalizeTransitionDuration("bad"), 0.45);
});

test("scene editor exposes transition duration options", async () => {
  const source = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(source, /data-training-transition-duration/);
  assert.match(source, /value="0.25"/);
  assert.match(source, /value="0.45"/);
  assert.match(source, /value="0.7"/);
});

test("renderer uses each scene transition duration", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /transitionDuration/);
  assert.match(source, /normalizeTransitionDuration/);
});
