import test from "node:test";
import assert from "node:assert/strict";
import { createSlideTimeline, updateSlideDuration, moveSlide, getTimelineDuration, addSlide, removeSlide, getNarrationMatchedSlideDuration } from "../presentation-timeline.mjs";
import { getNarratedSlides } from "../presentation-render.mjs";

const slides = [{ id: "s1", title: "Giriş" }, { id: "s2", title: "Konu" }];

test("creates a default timeline with editable per-slide durations", () => {
  const timeline = createSlideTimeline(slides, 30);
  assert.equal(timeline.length, 2);
  assert.equal(timeline[0].durationSeconds, 30);
  assert.equal(timeline[1].startSeconds, 30);
  assert.equal(getTimelineDuration(timeline), 60);
});

test("updates one slide duration and recalculates following start times", () => {
  const timeline = updateSlideDuration(createSlideTimeline(slides, 20), "s1", 45);
  assert.equal(timeline[0].durationSeconds, 45);
  assert.equal(timeline[1].startSeconds, 45);
  assert.equal(getTimelineDuration(timeline), 65);
});

test("clamps invalid durations to the supported range", () => {
  assert.equal(updateSlideDuration(createSlideTimeline(slides), "s1", 0)[0].durationSeconds, 1);
  assert.equal(updateSlideDuration(createSlideTimeline(slides), "s1", 9999)[0].durationSeconds, 600);
});

test("reorders slides and rebuilds the timeline", () => {
  const timeline = moveSlide(createSlideTimeline(slides, 12), "s2", 0);
  assert.deepEqual(timeline.map(slide => slide.id), ["s2", "s1"]);
  assert.equal(timeline[1].startSeconds, 12);
});

test("keeps per-slide narration and transition settings when duration changes", () => {
  const base = createSlideTimeline(slides, 10);
  base[0].narration = "Merhaba";
  base[0].transition = "fade";
  const updated = updateSlideDuration(base, "s1", 25);
  assert.equal(updated[0].narration, "Merhaba");
  assert.equal(updated[0].transition, "fade");
});

test("preserves generated slide audio when duration and order are edited", () => {
  const base = createSlideTimeline(slides, 10);
  const audioBlob = { type: "audio/wav", size: 128 };
  base[0].audioBlob = audioBlob;
  const longer = updateSlideDuration(base, "s1", 25);
  assert.equal(longer[0].audioBlob, audioBlob);
  const reordered = moveSlide(longer, "s2", 0);
  assert.equal(reordered[1].audioBlob, audioBlob);
});

test("normalizes slider duration values to whole seconds between 1 and 600", async () => {
  const { clampSlideDuration } = await import("../presentation-timeline.mjs");
  assert.equal(clampSlideDuration(37.8), 38);
  assert.equal(clampSlideDuration(0), 1);
  assert.equal(clampSlideDuration(700), 600);
});

test("adds a slide at the end while keeping existing slide content", () => {
  const base = createSlideTimeline(slides, 15);
  const added = addSlide(base, { id: "s3", title: "Yeni", source: "image-canvas" });
  assert.deepEqual(added.map(slide => slide.id), ["s1", "s2", "s3"]);
  assert.equal(added[2].startSeconds, 30);
  assert.equal(added[0].title, "Giriş");
});

test("removes a selected slide and recalculates following start times", () => {
  const base = createSlideTimeline(slides, 15);
  const removed = removeSlide(base, "s1");
  assert.deepEqual(removed.map(slide => slide.id), ["s2"]);
  assert.equal(removed[0].startSeconds, 0);
});

test("does not remove the final remaining slide", () => {
  const base = createSlideTimeline([slides[0]], 15);
  assert.equal(removeSlide(base, "s1").length, 1);
});

test("selects only slides with narration audio; other slides remain valid", () => {
  const base = createSlideTimeline([{ id: "s1" }, { id: "s2" }, { id: "s3" }], 10);
  base[1].audioBlob = { type: "audio/wav" };
  assert.deepEqual(getNarratedSlides(base).map(slide => slide.id), ["s2"]);
  assert.equal(getNarratedSlides(base).length, 1);
  assert.equal(getNarratedSlides(base).length < base.length, true);
});

test("video can have no narration audio at all", () => {
  assert.deepEqual(getNarratedSlides(createSlideTimeline(slides)), []);
});


test("matches slide duration to narration length with a one-second reading hold", () => {
  assert.equal(getNarrationMatchedSlideDuration(3), 4);
  assert.equal(getNarrationMatchedSlideDuration(3.2), 5);
  assert.equal(getNarrationMatchedSlideDuration(0.2), 2);
});

test("clamps narration-matched slide duration to supported limits", () => {
  assert.equal(getNarrationMatchedSlideDuration(900), 600);
  assert.equal(getNarrationMatchedSlideDuration(3, 0), 3);
  assert.throws(() => getNarrationMatchedSlideDuration(-1), /Geçerli ses süresi/);
});
