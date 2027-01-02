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

import { createHistory, pushHistory, undoHistory, redoHistory } from "../design-editor.mjs";

test("design history supports undo and redo without mutating previous states", () => {
  let history = createHistory({ title: "A", elements: [] });
  history = pushHistory(history, { title: "B", elements: [{ id: "one" }] });
  assert.deepEqual(undoHistory(history).present, { title: "A", elements: [] });
  assert.deepEqual(redoHistory(history).present, { title: "B", elements: [{ id: "one" }] });
  assert.equal(history.present.title, "B");
});

test("new edits after undo discard the redo branch", () => {
  let history = createHistory({ value: 1 });
  history = pushHistory(history, { value: 2 });
  history = undoHistory(history);
  history = pushHistory(history, { value: 3 });
  assert.equal(history.present.value, 3);
  assert.equal(redoHistory(history).present.value, 3);
});

test("rotation is normalized to a finite angle", () => {
  const element = normalizeDesignElement({ type: "rect", rotation: 450 });
  assert.equal(element.rotation, 450);
  const invalid = normalizeDesignElement({ type: "rect", rotation: "bad" });
  assert.equal(invalid.rotation, 0);
});


import { hitTestDesignElement } from "../design-editor.mjs";

test("text elements remain selectable at their visible rotated canvas position", () => {
  const text = { id: "text-1", type: "text", x: 100, y: 100, width: 300, height: 100, rotation: 90 };
  assert.equal(hitTestDesignElement([text], { x: 300, y: 150 })?.id, "text-1");
  assert.equal(hitTestDesignElement([text], { x: 350, y: 150 }), null);
});

test("topmost overlapping design element is selected first", () => {
  const elements = [
    { id: "bottom", type: "text", x: 10, y: 10, width: 100, height: 60, rotation: 0 },
    { id: "top", type: "rect", x: 30, y: 20, width: 100, height: 60, rotation: 0 }
  ];
  assert.equal(hitTestDesignElement(elements, { x: 50, y: 40 })?.id, "top");
});


test("text formatting defaults to left alignment and regular weight", () => {
  const element = createDesignElement("text");
  assert.equal(element.textAlign, "left");
  assert.equal(element.fontWeight, "700");
});

test("text formatting normalization accepts supported alignment and weight values", () => {
  const element = normalizeDesignElement({ type: "text", textAlign: "center", fontWeight: "400" });
  assert.equal(element.textAlign, "center");
  assert.equal(element.fontWeight, "400");
  const invalid = normalizeDesignElement({ type: "text", textAlign: "middle", fontWeight: "900" });
  assert.equal(invalid.textAlign, "left");
  assert.equal(invalid.fontWeight, "700");
});
