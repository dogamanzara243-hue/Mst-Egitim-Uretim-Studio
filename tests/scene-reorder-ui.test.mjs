import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("scene cards expose move-up and move-down controls", async () => {
  const source = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(source, /data-scene-move="up"/);
  assert.match(source, /data-scene-move="down"/);
});

test("scene reorder moves existing DOM cards and refreshes scene timing", async () => {
  const source = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(source, /insertBefore\(card, card\.previousElementSibling\)/);
  assert.match(source, /insertBefore\(card\.nextElementSibling, card\)/);
  assert.match(source, /refreshPackageFromEditor\(\)/);
});
