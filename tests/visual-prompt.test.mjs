import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVisualPrompt } from '../visual-prompt.mjs';

test('builds a Turkish educational image prompt from the scene fields', () => {
  const prompt = buildVisualPrompt({
    heading: 'Ankrajın temel kavramı',
    narration: 'Ankraj, sistemin dayandığı bağlantı unsurudur.',
    visualDirection: 'Kavramı sade bir şema ile açıkla.',
    aspectRatio: '16:9'
  });
  assert.match(prompt, /Ankrajın temel kavramı/);
  assert.match(prompt, /Ankraj, sistemin dayandığı bağlantı unsurudur/);
  assert.match(prompt, /Kavramı sade bir şema ile açıkla/);
  assert.match(prompt, /16:9/);
  assert.match(prompt, /İçerikte bulunmayan teknik değer/);
});

test('handles missing scene fields without emitting undefined or null', () => {
  const prompt = buildVisualPrompt({});
  assert.doesNotMatch(prompt, /undefined|null/);
  assert.match(prompt, /Kurumsal eğitim infografiği/);
});

test('preserves Turkish characters and trims excess whitespace', () => {
  const prompt = buildVisualPrompt({
    heading: '  Güvenli bağlantı  ',
    narration: '  Doğrulama önemlidir.  '
  });
  assert.match(prompt, /Güvenli bağlantı/);
  assert.match(prompt, /Doğrulama önemlidir/);
});
