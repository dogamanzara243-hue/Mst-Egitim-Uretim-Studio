import test from "node:test";
import assert from "node:assert/strict";
import { stopRecorderSafely } from "../media-recorder-safety.mjs";

test("stops a recorder left active after a failed render", () => {
  const recorder = { state: "recording", stop() { this.state = "inactive"; } };

  assert.equal(stopRecorderSafely(recorder), true);
  assert.equal(recorder.state, "inactive");
});

test("does not stop an already inactive recorder", () => {
  let calls = 0;
  const recorder = { state: "inactive", stop() { calls += 1; } };

  assert.equal(stopRecorderSafely(recorder), false);
  assert.equal(calls, 0);
});

test("does not mask the original render error if recorder.stop throws", () => {
  const recorder = { state: "recording", stop() { throw new Error("stop failed"); } };

  assert.equal(stopRecorderSafely(recorder), false);
});
