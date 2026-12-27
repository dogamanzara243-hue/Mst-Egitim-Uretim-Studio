import test from 'node:test';
import assert from 'node:assert/strict';
import { synthesizeEnpeScenes } from '../enpe-multi-speaker.mjs';

test('synthesizes scene dialogue with selected voices and returns WAV plus scene cues', async () => {
  const calls = [];
  const engine = {
    async synthesize(text, voiceId, options) {
      calls.push({ text, voiceId, speed: options.speed });
      return { samples: new Float32Array([0.2, 0.3]), sampleRate: 10, duration: 0.2 };
    }
  };
  const result = await synthesizeEnpeScenes({
    scenes: [
      { narration: '[[kadin_1]]Merhaba. [[erkek_2]]Hoş geldiniz.', voiceId: 'erkek_1' },
      { narration: 'Dersimize başlayalım.', voiceId: 'kadin_2' }
    ],
    engine,
    speed: 1.1
  });
  assert.deepEqual(calls.map(call => call.voiceId), ['kadin_1', 'erkek_2', 'kadin_2']);
  assert.ok(calls.every(call => call.speed === 1.1));
  assert.equal(result.audioBlob.type, 'audio/wav');
  assert.equal(result.sampleRate, 10);
  assert.equal(result.cues.length, 3);
  assert.equal(result.sceneCues.length, 2);
  assert.equal(result.sceneCues[0].text, 'Merhaba. Hoş geldiniz.');
  assert.equal(result.sceneCues[1].sceneIndex, 1);
});

test('rejects inconsistent sample rates rather than corrupting the merged WAV', async () => {
  let call = 0;
  const engine = {
    async synthesize() {
      call++;
      return { samples: new Float32Array([0.1]), sampleRate: call === 1 ? 24000 : 48000 };
    }
  };
  await assert.rejects(() => synthesizeEnpeScenes({
    scenes: [{ narration: '[[kadin_1]]Birinci cümle. [[erkek_2]]İkinci cümle.' }],
    engine
  }), /örnekleme hızları eşleşmiyor/);
});
