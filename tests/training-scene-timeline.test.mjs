import test from "node:test";
import assert from "node:assert/strict";
import { createTrainingSceneTimeline, updateTrainingScene, moveTrainingScene, addTrainingScene, removeTrainingScene } from "../training-scene-timeline.mjs";

const sourceScenes = [
  { scene_number: 1, heading: "Giriş", narration: "İlk sahne", estimated_seconds: 12, visual_direction: "Açılış" },
  { scene_number: 2, heading: "Konu", narration: "İkinci sahne", estimated_seconds: 18, visual_direction: "Şema" }
];

test("adapts generated training scenes to editable montage scenes without losing lesson content", () => {
  const timeline = createTrainingSceneTimeline(sourceScenes);
  assert.deepEqual(timeline.map(scene => scene.id), ["training-scene-1", "training-scene-2"]);
  assert.equal(timeline[0].title, "Giriş");
  assert.equal(timeline[0].narration, "İlk sahne");
  assert.equal(timeline[1].startSeconds, 12);
  assert.equal(timeline[1].durationSeconds, 18);
  assert.equal(timeline[0].visualDirection, "Açılış");
});

test("preserves image and audio assets when a scene setting changes", () => {
  const image = { name: "scene.jpg" };
  const audio = { type: "audio/wav" };
  const base = createTrainingSceneTimeline([{ ...sourceScenes[0], imageFile: image, audioBlob: audio }]);
  const changed = updateTrainingScene(base, "training-scene-1", { durationSeconds: 24, transition: "cut" });
  assert.equal(changed[0].imageFile, image);
  assert.equal(changed[0].audioBlob, audio);
  assert.equal(changed[0].durationSeconds, 24);
  assert.equal(changed[0].transition, "cut");
});

test("reorders, adds and removes scenes while recalculating timeline positions", () => {
  const base = createTrainingSceneTimeline(sourceScenes);
  const moved = moveTrainingScene(base, "training-scene-2", 0);
  assert.deepEqual(moved.map(scene => scene.title), ["Konu", "Giriş"]);
  assert.equal(moved[1].startSeconds, 18);
  const added = addTrainingScene(moved, { id: "extra", title: "Ek sahne", narration: "Ek", durationSeconds: 5 });
  assert.equal(added.length, 3);
  assert.equal(added[2].startSeconds, 30);
  const removed = removeTrainingScene(added, "training-scene-2");
  assert.equal(removed.length, 2);
  assert.equal(removed[1].startSeconds, 12);
});

test("does not remove the last training scene and clamps duration values", () => {
  const base = createTrainingSceneTimeline([sourceScenes[0]]);
  assert.equal(removeTrainingScene(base, "training-scene-1").length, 1);
  assert.equal(updateTrainingScene(base, "training-scene-1", { durationSeconds: 0 })[0].durationSeconds, 1);
  assert.equal(updateTrainingScene(base, "training-scene-1", { durationSeconds: 999 })[0].durationSeconds, 600);
});
