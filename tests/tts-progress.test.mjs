import test from "node:test";
import assert from "node:assert/strict";
import { getSynthesisProgress } from "../tts-progress.mjs";

test("reports zero progress at the start of a multi-segment synthesis", () => {
  assert.deepEqual(getSynthesisProgress({ completed: 0, total: 4 }), {
    percent: 0, completed: 0, total: 4
  });
});

test("combines completed segments with the current Enpe sentence and denoising step", () => {
  assert.deepEqual(getSynthesisProgress({
    completed: 1, total: 4,
    detail: { sentence: 2, sentences: 3, step: 5, total: 10 }
  }), { percent: 37.5, completed: 1, total: 4 });
});

test("clamps malformed or over-complete progress to a safe percentage", () => {
  assert.deepEqual(getSynthesisProgress({ completed: 8, total: 4 }), {
    percent: 100, completed: 4, total: 4
  });
  assert.deepEqual(getSynthesisProgress({ completed: 0, total: 0 }), {
    percent: 0, completed: 0, total: 0
  });
});
