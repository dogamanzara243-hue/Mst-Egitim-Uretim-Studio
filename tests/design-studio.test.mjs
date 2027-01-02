import test from "node:test";
import assert from "node:assert/strict";
import { DESIGN_TEMPLATES, getDesignTemplate, buildCoverPrompt, getCoverDimensions } from "../design-studio.mjs";

test("design studio exposes the four education template categories", () => {
  assert.deepEqual(DESIGN_TEMPLATES.map(item => item.id), ["military", "rescue", "academic", "infographic"]);
});

test("unknown template safely falls back to the academic template", () => {
  assert.equal(getDesignTemplate("not-real").id, "academic");
});

test("cover dimensions support landscape, portrait and square formats", () => {
  assert.deepEqual(getCoverDimensions("16:9"), { width: 1280, height: 720 });
  assert.deepEqual(getCoverDimensions("9:16"), { width: 720, height: 1280 });
  assert.deepEqual(getCoverDimensions("1:1"), { width: 1080, height: 1080 });
});

test("AI visual prompt includes the selected style and user supplied title", () => {
  const prompt = buildCoverPrompt({ templateId: "rescue", title: "Afet Farkındalık Eğitimi", subtitle: "Temel bilgiler" });
  assert.match(prompt, /Afet Farkındalık Eğitimi/);
  assert.match(prompt, /afet ve arama kurtarma/);
  assert.match(prompt, /Temel bilgiler/);
});

test("custom cover colors accept valid hex values and fall back safely", async () => {
  const { normalizeDesignColor } = await import("../design-studio.mjs");
  assert.equal(normalizeDesignColor("#12aBcF", "#000000"), "#12aBcF");
  assert.equal(normalizeDesignColor("#abc", "#000000"), "#abc");
  assert.equal(normalizeDesignColor("red", "#123456"), "#123456");
  assert.equal(normalizeDesignColor("#12345", "#654321"), "#654321");
});

test("cover palette uses template colors unless valid overrides are supplied", async () => {
  const { getDesignPalette } = await import("../design-studio.mjs");
  assert.deepEqual(getDesignPalette("rescue"), ["#172b3b", "#e87524", "#f7f1e7"]);
  assert.deepEqual(getDesignPalette("rescue", ["#111111", "invalid", "#eeeeee"]), ["#111111", "#e87524", "#eeeeee"]);
});

test("design output presets define cover, poster and infographic dimensions", async () => {
  const { getDesignOutput } = await import("../design-studio.mjs");
  assert.deepEqual(getDesignOutput("cover"), { id: "cover", label: "Eğitim kapağı", width: 1280, height: 720 });
  assert.deepEqual(getDesignOutput("poster"), { id: "poster", label: "Eğitim posteri", width: 1240, height: 1754 });
  assert.deepEqual(getDesignOutput("infographic"), { id: "infographic", label: "Dikey infografik", width: 1080, height: 1920 });
  assert.equal(getDesignOutput("unknown").id, "cover");
});

test("poster content is normalized into safe non-empty lines", async () => {
  const { normalizeDesignContent } = await import("../design-studio.mjs");
  assert.deepEqual(normalizeDesignContent("  İlk madde\n\nİkinci madde  "), ["İlk madde", "İkinci madde"]);
  assert.deepEqual(normalizeDesignContent(""), []);
  assert.equal(normalizeDesignContent("x".repeat(300))[0].length, 180);
});


test("poster text wraps long content into readable lines", async () => {
  const { wrapDesignText } = await import("../design-studio.mjs");
  assert.deepEqual(wrapDesignText("Ana emniyet noktalarının kontrol edilmesi", 14), [
    "Ana emniyet", "noktalarının", "kontrol", "edilmesi"
  ]);
});

test("design prompt describes the selected poster or infographic output", async () => {
  const { buildDesignPrompt } = await import("../design-studio.mjs");
  const poster = buildDesignPrompt({ outputType: "poster", templateId: "rescue", title: "Afet Farkındalık", content: "Tahliye\nToplanma alanı" });
  assert.match(poster, /A4 eğitim posteri/);
  assert.match(poster, /Tahliye/);
  const infographic = buildDesignPrompt({ outputType: "infographic", templateId: "academic", title: "İş Güvenliği" });
  assert.match(infographic, /dikey eğitim infografiği/);
});
