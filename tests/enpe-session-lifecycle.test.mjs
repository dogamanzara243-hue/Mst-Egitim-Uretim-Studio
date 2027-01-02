import test from "node:test";
import assert from "node:assert/strict";
import { createSessionsSafely } from "../enpe-tts-engine.mjs";

test("releases every session already created when a later ONNX session fails", async () => {
  const released = [];
  let calls = 0;
  const createSession = async model => {
    calls += 1;
    if (model === "vocos") throw new Error("vocos model failed");
    return { release: async () => released.push(model) };
  };

  await assert.rejects(
    createSessionsSafely(createSession, ["encoder", "decoder", "vocos"], {}),
    /vocos model failed/
  );

  assert.deepEqual(released, ["encoder", "decoder"]);
  assert.equal(calls, 3);
});

test("returns all sessions when every ONNX model loads successfully", async () => {
  const createSession = async model => ({ model, release: async () => {} });
  const sessions = await createSessionsSafely(createSession, ["encoder", "decoder", "vocos"], {});

  assert.deepEqual(sessions.map(session => session.model), ["encoder", "decoder", "vocos"]);
});
