import test from "node:test";
import assert from "node:assert/strict";
import { buildImageGenerationUrl, getImageDimensions } from "../image-generation.mjs";

test("builds a free image endpoint URL with an encoded prompt", () => {
  const url = new URL(buildImageGenerationUrl("ankraj ve emniyet noktası", "16:9"));
  assert.equal(url.origin, "https://image.pollinations.ai");
  assert.match(url.pathname, /ankraj%20ve%20emniyet%20noktas%C4%B1/);
  assert.equal(url.searchParams.get("width"), "768");
  assert.equal(url.searchParams.get("height"), "432");
});

test("supports portrait and square aspect ratios", () => {
  assert.deepEqual(getImageDimensions("9:16"), { width: 432, height: 768 });
  assert.deepEqual(getImageDimensions("1:1"), { width: 768, height: 768 });
});

test("falls back to landscape for unknown aspect ratios", () => {
  assert.deepEqual(getImageDimensions("unknown"), { width: 768, height: 432 });
});

test("rejects empty prompts", () => {
  assert.throws(() => buildImageGenerationUrl("  "), /Prompt boş olamaz/);
});
