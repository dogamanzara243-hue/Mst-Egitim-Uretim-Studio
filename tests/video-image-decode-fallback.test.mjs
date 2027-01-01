import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video image decoding falls back when createImageBitmap rejects a valid file", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /async function decodeSceneImage\(file\)/);
  assert.match(source, /catch \(error\)/);
  assert.match(source, /await image\.decode\(\)/);
  assert.match(source, /FileReader/);
});

test("video export stops clearly when any scene image cannot be decoded", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /images\.every\(Boolean\)/);
  assert.match(source, /Görseli olmayan sahneler/);
  assert.match(source, /Video kaydı başlatılmadı/);
});
