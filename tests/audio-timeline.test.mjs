import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeAudioSegments, wavBlob, buildSceneTimings } from '../audio-timeline.mjs';

test('merges voice segments with silence and derives exact cue times', () => {
  const result = mergeAudioSegments([
    { text: 'Merhaba.', voiceId: 'kadin_1', audio: new Float32Array([0.1, 0.2]) },
    { text: 'Selam.', voiceId: 'erkek_2', audio: new Float32Array([0.3]) }
  ], 10, 0.2);
  assert.deepEqual([...result.samples].map(value => Number(value.toFixed(3))), [0.1, 0.2, 0, 0, 0.3]);
  assert.deepEqual(result.cues, [
    { start: 0, end: 0.2, text: 'Merhaba.', voiceId: 'kadin_1', sceneIndex: 0 },
    { start: 0.4, end: 0.5, text: 'Selam.', voiceId: 'erkek_2', sceneIndex: 1 }
  ]);
  assert.deepEqual(result.sceneCues, [
    { start: 0, end: 0.2, text: 'Merhaba.', sceneIndex: 0 },
    { start: 0.4, end: 0.5, text: 'Selam.', sceneIndex: 1 }
  ]);
  assert.equal(result.duration, 0.5);
});

test('skips empty audio without creating empty cues', () => {
  const result = mergeAudioSegments([
    { text: 'Boş.', voiceId: 'kadin_1', audio: new Float32Array(0) },
    { text: 'Dolu.', voiceId: 'erkek_1', audio: new Float32Array([0.5, 0.5]) }
  ], 2, 0);
  assert.deepEqual(result.cues, [{ start: 0, end: 1, text: 'Dolu.', voiceId: 'erkek_1', sceneIndex: 0 }]);
});

test('writes a mono PCM WAV header with the actual sample rate', async () => {
  const blob = wavBlob(new Float32Array([0, 0.5, -0.5]), 24000);
  const bytes = new DataView(await blob.arrayBuffer());
  assert.equal(blob.type, 'audio/wav');
  assert.equal(bytes.getUint32(24, true), 24000);
  assert.equal(bytes.getUint32(40, true), 6);
});

test('groups multiple dialogue voices into one video scene interval', () => {
  const result = mergeAudioSegments([
    { text: 'Birinci.', voiceId: 'kadin_1', sceneIndex: 4, audio: new Float32Array([1, 1]) },
    { text: 'İkinci.', voiceId: 'erkek_2', sceneIndex: 4, audio: new Float32Array([1]) }
  ], 10, 0.1);
  assert.deepEqual(result.sceneCues, [
    { start: 0, end: 0.4, text: 'Birinci. İkinci.', sceneIndex: 4 }
  ]);
  assert.equal(result.cues.length, 2);
});

test('maps real audio cues by sceneIndex rather than cue array position', () => {
  const scenes = [
    { narration: 'Scene one.' },
    { narration: 'Scene two.' },
    { narration: 'Scene three.' }
  ];
  const timings = buildSceneTimings(scenes, [
    { sceneIndex: 2, start: 3.2, end: 5.1 },
    { sceneIndex: 0, start: 0, end: 1.8 },
    { sceneIndex: 1, start: 2, end: 3 }
  ], 5.1);
  assert.deepEqual(timings, [
    { start: 0, end: 1.8 },
    { start: 2, end: 3 },
    { start: 3.2, end: 5.1 }
  ]);
});

test('keeps fallback scene timing inside neighboring real cue boundaries', () => {
  const timings = buildSceneTimings([
    { narration: 'First.' }, { narration: 'Missing cue.' }, { narration: 'Third.' }
  ], [
    { sceneIndex: 0, start: 0, end: 1 },
    { sceneIndex: 2, start: 3, end: 4 }
  ], 4);
  assert.equal(timings[0].end, 1);
  assert.equal(timings[1].start, 1);
  assert.equal(timings[1].end, 3);
  assert.deepEqual(timings[2], { start: 3, end: 4 });
});
