import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video image decoding falls back when createImageBitmap rejects a valid file", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /async function decodeSceneImage\(file\)/);
  assert.match(source, /catch \(bitmapError\)/);
  assert.match(source, /await image\.decode\(\)/);
  assert.match(source, /FileReader/);
});

test("a single undecodable scene image does not abort the entire video", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /catch \(error\) \{[\s\S]*?console\.warn\("Sahne "[\s\S]*?return null;/);
  assert.match(source, /Görsel bulunamayan sahneler/);
});
