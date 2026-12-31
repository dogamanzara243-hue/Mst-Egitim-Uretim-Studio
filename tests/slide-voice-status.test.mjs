import test from "node:test";
import assert from "node:assert/strict";
import { getSlideVoiceStatus } from "../slide-voice-status.mjs";

test("shows processing while narration is being generated", () => {
  assert.deepEqual(getSlideVoiceStatus("processing", false), {
    label: "Seslendiriliyor…", symbol: "◌", state: "processing"
  });
});

test("shows a green-check ready state after narration succeeds", () => {
  assert.deepEqual(getSlideVoiceStatus("ready", true), {
    label: "Ses hazır", symbol: "✓", state: "success", durationLabel: ""
  });
});

test("shows a retryable error state when narration fails", () => {
  assert.deepEqual(getSlideVoiceStatus("error", false), {
    label: "Ses oluşturulamadı · Tekrar deneyin", symbol: "!", state: "error"
  });
});

test("treats an existing audio blob as ready after timeline rerender", () => {
  assert.equal(getSlideVoiceStatus("", true).state, "success");
});


test("shows the measured narration duration beside a ready slide", () => {
  assert.deepEqual(getSlideVoiceStatus("ready", true, 5.2), {
    label: "Ses hazır", symbol: "✓", state: "success", durationLabel: "Ses süresi: yaklaşık 6 sn"
  });
});
