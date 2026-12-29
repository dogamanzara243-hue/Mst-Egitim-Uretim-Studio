import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLE_PRESETS, getStylePreset, buildStyledVisualPrompt } from '../style-engine.mjs';

test('provides six distinct visual styles with stable identifiers', () => {
  assert.deepEqual(STYLE_PRESETS.map(style => style.id), [
    'realistic', '3d', 'anime', '2d', 'sketch', 'pixel-art'
  ]);
  assert.equal(new Set(STYLE_PRESETS.map(style => style.prompt)).size, 6);
});

test('returns a style preset by identifier', () => {
  assert.equal(getStylePreset('anime').label, 'Anime');
  assert.match(getStylePreset('3d').prompt, /3D/);
});

test('appends the selected visual style without losing the educational prompt', () => {
  const base = 'SAHNE BAŞLIĞI: Ankraj kavramı\n\nDOĞRULUK: Teknik değer uydurma.';
  const result = buildStyledVisualPrompt(base, 'realistic');
  assert.ok(result.startsWith(base));
  assert.match(result, /FOTOĞRAF GERÇEKÇİLİĞİ/);
  assert.match(result, /Teknik değer uydurma/);
});

test('rejects unknown style identifiers instead of silently selecting another style', () => {
  assert.throws(() => getStylePreset('unknown'), /Bilinmeyen görsel tarzı/);
  assert.throws(() => buildStyledVisualPrompt('Prompt', 'unknown'), /Bilinmeyen görsel tarzı/);
});

test('rejects an empty base prompt', () => {
  assert.throws(() => buildStyledVisualPrompt('  ', 'anime'), /Görsel promptu boş olamaz/);
});
