import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSubtitleStyle } from "../subtitle-style.mjs";

test("normalizes supported subtitle style settings", () => {
  assert.deepEqual(normalizeSubtitleStyle({ size: 30, position: "top", color: "#ffcc00", background: "none" }), {
    size: 30, position: "top", color: "#ffcc00", background: "none"
  });
});

test("uses safe defaults for invalid or out-of-range subtitle settings", () => {
  assert.deepEqual(normalizeSubtitleStyle({ size: 99, position: "middle", color: "red", background: "bad" }), {
    size: 22, position: "bottom", color: "#ffffff", background: "dark"
  });
});
