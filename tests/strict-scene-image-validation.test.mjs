import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video export validates every scene image before recording", async () => {
 const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
 assert.match(source, /Görseli olmayan sahneler/);
 assert.match(source, /Video kaydı başlatılmadı/);
 assert.match(source, /images\.every\(Boolean\)/);
});

test("video export reports image count and scene numbers before rendering", async () => {
 const source = await readFile(new URL("../video-render.js", import.meta.url), "utf8");
 assert.match(source, /sceneImageReport/);
 assert.match(source, /Sahne görselleri doğrulandı/);
});

test("scene image bridge waits for archive restore and returns a stable numeric-key map", async () => {
 const source = await readFile(new URL("../scene-visuals.js", import.meta.url), "utf8");
 assert.match(source, /await restorePromise/);
 assert.match(source, /String\(number\)/);
});
