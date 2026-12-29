import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("PPTX shape flips do not mirror the text body", async () => {
  const source = await readFile(new URL("../vendor/pptx-browser/src/render.js", import.meta.url), "utf8");
  const start = source.indexOf("// Render text body (outside rotation");
  const end = source.indexOf("export function getDefaultFontSize", start);
  assert.ok(start >= 0 && end > start, "text body rendering block must exist");
  const textBlock = source.slice(start, end);
  assert.match(textBlock, /if \(rot !== 0\)/, "text should retain shape rotation");
  assert.doesNotMatch(textBlock, /flipH|flipV/, "horizontal and vertical shape flips must not mirror readable text");
});
