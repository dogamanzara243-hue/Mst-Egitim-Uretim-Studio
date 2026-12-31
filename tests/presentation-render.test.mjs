import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getFadeThroughBackground, getSlideAudioStart, getScheduledSlideAudioTime, getSupportedRecorderMimeTypes, startRecorder } from "../presentation-render.mjs";

test("video renderer imports the slide audio start helper it calls", async () => {
  const source = await readFile(new URL("../presentation-studio.js", import.meta.url), "utf8");
  assert.match(source, /import\\s*\\{[^}]*\\bgetSlideAudioStart\\b[^}]*\\}\\s*from\\s*["\\']\\.\\/presentation-render\\.mjs["\\']/);
});

test("fade transitions never blend two slides' text over each other", () => {
  assert.deepEqual(getFadeThroughBackground(0), { oldAlpha: 1, newAlpha: 0 });
  assert.deepEqual(getFadeThroughBackground(0.25), { oldAlpha: 0.5, newAlpha: 0 });
  assert.deepEqual(getFadeThroughBackground(0.5), { oldAlpha: 0, newAlpha: 0 });
  assert.deepEqual(getFadeThroughBackground(0.75), { oldAlpha: 0, newAlpha: 0.5 });
  assert.deepEqual(getFadeThroughBackground(1), { oldAlpha: 0, newAlpha: 1 });
});

test("slide narration starts at the slide's recalculated timeline position", () => {
  assert.equal(getSlideAudioStart({ startSeconds: 12 }), 12);
  assert.equal(getSlideAudioStart({ startSeconds: -2 }), 0);
});

test("schedules narration at the slide start instead of seeking into the audio", () => {
  assert.equal(getScheduledSlideAudioTime(5, { startSeconds: 12 }), 17);
  assert.equal(getScheduledSlideAudioTime(5, { startSeconds: 0 }), 5);
});

test("selects supported WebM recorder formats with audio-first and video fallbacks", () => {
  const supported = getSupportedRecorderMimeTypes(type => type === "video/webm;codecs=vp8" || type === "video/webm");
  assert.deepEqual(supported, ["video/webm;codecs=vp8", "video/webm"]);
});

test("prefers an audio-capable WebM format when narration is present", () => {
  const supported = getSupportedRecorderMimeTypes(
    type => type === "video/webm;codecs=vp8" || type === "video/webm",
    true
  );
  assert.deepEqual(supported, ["video/webm"]);
});

test("starts a recorder without depending on a delayed start event", () => {
  const recorder = { state: "inactive", start(timeslice) { this.timeslice = timeslice; this.state = "recording"; } };
  assert.equal(startRecorder(recorder), true);
  assert.equal(recorder.state, "recording");
  assert.equal(recorder.timeslice, 1000);
});

test("reports when a recorder refuses to enter the recording state", () => {
  const recorder = { state: "inactive", start() {} };
  assert.throws(() => startRecorder(recorder), /kayıt durumuna geçemedi/i);
});

test("returns no explicit formats when MediaRecorder capability is unavailable", () => {
  assert.deepEqual(getSupportedRecorderMimeTypes(null), []);
});
