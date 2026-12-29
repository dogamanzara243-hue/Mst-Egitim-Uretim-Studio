import test from "node:test";
import assert from "node:assert/strict";
import { buildArchiveProjectId, validateSceneImage } from "../image-archive.mjs";

test("creates a stable project key from course and lesson code", () => {
  assert.equal(buildArchiveProjectId("Ağır Seviye Arama Kurtarma", "1.2.1"), "agir-seviye-arama-kurtarma__1-2-1");
});

test("normalizes missing fields into a stable fallback key", () => {
  assert.equal(buildArchiveProjectId("", ""), "mst-egitim__genel");
});

test("accepts supported image types within the size limit", () => {
  assert.equal(validateSceneImage({ type: "image/png", size: 1024 }), true);
  assert.equal(validateSceneImage({ type: "image/webp", size: 10 * 1024 * 1024 }), true);
});

test("rejects unsupported, empty and oversized image files", () => {
  assert.equal(validateSceneImage({ type: "image/gif", size: 100 }), false);
  assert.equal(validateSceneImage({ type: "image/jpeg", size: 0 }), false);
  assert.equal(validateSceneImage({ type: "image/jpeg", size: 10 * 1024 * 1024 + 1 }), false);
});
