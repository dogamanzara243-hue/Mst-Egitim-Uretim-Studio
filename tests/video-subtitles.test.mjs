import test from "node:test";
import assert from "node:assert/strict";
import { getActiveSubtitle } from "../video-subtitles.mjs";

const cues = [
  { start: 0, end: 2, text: "Birinci cümle.", sceneIndex: 0 },
  { start: 2.2, end: 4.5, text: "İkinci cümle.", sceneIndex: 0 },
  { start: 4.5, end: 6, text: "Diğer sahne.", sceneIndex: 1 }
];

test("returns only the cue active at the current audio time and scene", () => {
  assert.equal(getActiveSubtitle(cues, 1, 0), "Birinci cümle.");
  assert.equal(getActiveSubtitle(cues, 3, 0), "İkinci cümle.");
  assert.equal(getActiveSubtitle(cues, 5, 1), "Diğer sahne.");
});

test("returns no subtitle in pauses and outside cue intervals", () => {
  assert.equal(getActiveSubtitle(cues, 2.1, 0), "");
  assert.equal(getActiveSubtitle(cues, 8, 1), "");
  assert.equal(getActiveSubtitle(cues, -1, 0), "");
});

test("does not show a cue belonging to another scene", () => {
  assert.equal(getActiveSubtitle(cues, 5, 0), "");
});

test("subtitle rendering is enabled by default and can be disabled explicitly", async () => {
  const { isSubtitleEnabled } = await import("../video-subtitles.mjs");
  assert.equal(isSubtitleEnabled(undefined), true);
  assert.equal(isSubtitleEnabled("on"), true);
  assert.equal(isSubtitleEnabled("off"), false);
});
