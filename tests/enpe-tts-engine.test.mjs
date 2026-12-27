import test from 'node:test';
import assert from 'node:assert/strict';
import { ENPE_VOICES, ENPE_MODES, EnpeTTS } from '../enpe-tts-engine.mjs';

test('exposes all nine source voice profiles without loading model assets', () => {
  assert.equal(ENPE_VOICES.length, 9);
  assert.equal(new Set(ENPE_VOICES.map(voice => voice.id)).size, 9);
  assert.ok(ENPE_VOICES.some(voice => voice.id === 'kadin_1'));
});

test('maps production modes to the source model folders and inference settings', () => {
  assert.deepEqual(ENPE_MODES.turbo6, { directory: 'onnx_turbo_6adim', steps: 6, cfgScale: 1 });
  assert.deepEqual(ENPE_MODES.studio10, { directory: 'onnx_studio', steps: 10, cfgScale: 1.65 });
  assert.deepEqual(ENPE_MODES.studio14, { directory: 'onnx_studio', steps: 14, cfgScale: 1.65 });
  assert.deepEqual(ENPE_MODES.studio16, { directory: 'onnx_studio', steps: 16, cfgScale: 1.65 });
});

test('rejects unknown modes before attempting browser model loading', async () => {
  await assert.rejects(() => EnpeTTS.load('unknown'), /Geçersiz Enpe üretim modu/);
});
