import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("PPTX renderer declares paragraph defaults before parsing bullets", async () => {
  const source = await readFile(new URL("../vendor/pptx-browser/src/render.js", import.meta.url), "utf8");
  const bulletCall = source.indexOf("const bullet = pPr ? parseBullet(pPr, defRPr, themeColors, themeData) : null;");
  assert.notEqual(bulletCall, -1, "paragraph bullet parsing must remain present");
  const declaration = source.lastIndexOf("const defRPr = g1(pPr, 'defRPr');", bulletCall);
  assert.notEqual(declaration, -1, "paragraph default run properties must be declared");
  assert.ok(declaration < bulletCall, "defRPr must be initialized before parseBullet reads it");
});
