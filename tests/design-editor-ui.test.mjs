import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("professional workshop exposes mobile-friendly canvas editing controls", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="designWorkshop"/);
  assert.match(html, /id="workshopCanvas"/);
  assert.match(html, /id="workshopAddText"/);
  assert.match(html, /id="workshopImage"/);
  assert.match(html, /id="workshopExport"/);
});

test("workshop editor uses pointer events for touch and mouse movement", async () => {
  const source = await readFile(new URL("../design-editor.js", import.meta.url), "utf8");
  assert.match(source, /pointerdown/);
  assert.match(source, /pointermove/);
  assert.match(source, /toBlob/);
});

test("workshop exposes undo redo rotation and corner resize controls", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const source = await readFile(new URL("../design-editor.js", import.meta.url), "utf8");
  assert.match(html, /id="workshopUndo"/);
  assert.match(html, /id="workshopRedo"/);
  assert.match(html, /id="workshopRotation"/);
  assert.match(source, /undoHistory/);
  assert.match(source, /redoHistory/);
  assert.match(source, /mode: resize \? "resize" : "move"/);
});
