import test from 'node:test';
import assert from 'node:assert/strict';
import { VOICES, resolveSceneSegments } from '../multi-speaker.mjs';

test('provides nine distinct Turkish voice profiles', () => {
  assert.equal(VOICES.length, 9);
  assert.equal(new Set(VOICES.map(v => v.id)).size, 9);
});

test('uses the scene voice when dialogue markers are absent', () => {
  assert.deepEqual(resolveSceneSegments('Merhaba dünya.', 'erkek_2'), [
    { voiceId: 'erkek_2', text: 'Merhaba dünya.' }
  ]);
});

test('dialogue markers override the scene voice and preserve segment order', () => {
  assert.deepEqual(resolveSceneSegments('[[kadin_1]]Merhaba. [[erkek_3]]Selam!', 'erkek_2'), [
    { voiceId: 'kadin_1', text: 'Merhaba.' },
    { voiceId: 'erkek_3', text: 'Selam!' }
  ]);
});

test('rejects unknown voice markers without losing their text', () => {
  assert.deepEqual(resolveSceneSegments('[[unknown]]Metin.', 'kadin_2'), [
    { voiceId: 'kadin_2', text: '[[unknown]] Metin.' }
  ]);
});

test('falls back to a valid default voice for invalid scene selection', () => {
  assert.deepEqual(resolveSceneSegments('Metin.', 'not-a-voice'), [
    { voiceId: 'kadin_1', text: 'Metin.' }
  ]);
});
