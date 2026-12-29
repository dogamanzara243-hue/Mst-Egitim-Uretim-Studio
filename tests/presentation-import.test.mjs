import test from "node:test";
import assert from "node:assert/strict";
import { formatPdfPageProgress } from "../presentation-import.mjs";

test("reports current page against the loaded PDF document page count", () => {
  assert.equal(formatPdfPageProgress(2, 18), "PDF sayfası hazırlanıyor: 2 / 18");
});

test("normalizes invalid page values without producing NaN", () => {
  assert.equal(formatPdfPageProgress("bad", undefined), "PDF sayfası hazırlanıyor: 0 / 0");
});
