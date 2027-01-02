import test from "node:test";
import assert from "node:assert/strict";
import { getEditorFormat, createDesignElement, normalizeDesignElement, clampElementPosition } from "../design-editor.mjs";

test("editor formats provide portrait, square and landscape canvases", () => {
  assert.deepEqual(getEditorFormat("poster"), { id: "poster", label: "A4 dikey", width: 900, height: 1273 });
  assert.equal(getEditorFormat("square").width, getEditorFormat("square").height);
  assert.ok(getEditorFormat("landscape").width > getEditorFormat("landscape").height);
});

test("new text and shape elements receive editable defaults", () => {
  assert.equal(createDesignElement("text").type, "text");
  assert.equal(createDesignElement("rect").width, 520);
  assert.equal(createDesignElement("circle").height, 180);
});

test("element normalization rejects invalid types and bounds unsafe values", () => {
  const element = normalizeDesignElement({ type: "script", x: -10, width: 0, fontSize: 999, color: "red", text: "x".repeat(600) });
  assert.equal(element.type, "text");
  assert.equal(element.x, 0);
  assert.equal(element.width, 20);
  assert.equal(element.fontSize, 180);
  assert.equal(element.color, "#245b91");
  assert.equal(element.text.length, 500);
});

test("element positions remain inside the canvas", () => {
  const element = clampElementPosition({ type: "rect", x: 900, y: 1300, width: 200, height: 100 }, 900, 1273);
  assert.equal(element.x, 700);
  assert.equal(element.y, 1173);
});
