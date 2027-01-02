import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("incoming scene animation does not erase the outgoing scene beneath it", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /function drawScene\([^)]*clearBackground\s*=\s*true/);
  assert.match(source, /sceneDuration,\(subtitlesEnabled[\s\S]*?\),false\);/);
});
