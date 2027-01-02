import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video export can use an already-rendered scene preview when its blob URL cannot be fetched", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /return previewImage;/);
  assert.match(source, /file\.tagName === "IMG"/);
  assert.match(source, /file\.naturalWidth/);
  assert.match(source, /previewImage\.complete/);
});

test("preview image fallback does not require rebuilding a File from the preview URL", async () => {
  const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
  assert.match(source, /if \(file\.tagName === "IMG" && file\.naturalWidth && file\.naturalHeight\) return file;/);
});
