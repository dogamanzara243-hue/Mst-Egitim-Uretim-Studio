import test from "node:test";
import assert from "node:assert/strict";
import { getFadeThroughBackground, getSlideAudioStart, getScheduledSlideAudioTime } from "../presentation-render.mjs";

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
