export const VOICES = Object.freeze([
  { id: 'kadin_1', label: 'Kadın 1', style: 'Doğal' },
  { id: 'erkek_4', label: 'Erkek 4', style: 'Dengeli' },
  { id: 'erkek_3', label: 'Erkek 3', style: 'Net' },
  { id: 'erkek_2', label: 'Erkek 2', style: 'Tok' },
  { id: 'erkek_1', label: 'Erkek 1', style: 'Sıcak' },
  { id: 'kadin_4', label: 'Kadın 4', style: 'Doğal' },
  { id: 'kadin_2', label: 'Kadın 2', style: 'Yumuşak' },
  { id: 'erkek_5', label: 'Erkek 5', style: 'Alternatif' },
  { id: 'kadin_3', label: 'Kadın 3', style: 'Net' }
]);

const VOICE_IDS = new Set(VOICES.map(({ id }) => id));
const DEFAULT_VOICE = 'kadin_1';

export function normalizeVoiceId(value, fallback = DEFAULT_VOICE) {
  return VOICE_IDS.has(value) ? value : (VOICE_IDS.has(fallback) ? fallback : DEFAULT_VOICE);
}

// Diyalog biçimi: [[kadin_1]] İlk konuşmacı. [[erkek_2]] İkinci konuşmacı.
// Bilinmeyen etiketler metin olarak korunur; kullanıcı içeriği kaybolmaz.
export function resolveSceneSegments(text, sceneVoice = DEFAULT_VOICE) {
  const source = String(text ?? '');
  const defaultVoice = normalizeVoiceId(sceneVoice);
  const marker = /\\[\\[([a-z0-9_]+)\\]\\]/g;
  const segments = [];
  let activeVoice = defaultVoice;
  let cursor = 0;
  let match;

  const append = (value, voiceId) => {
    const cleaned = value.replace(/\\s+/g, ' ').trim();
    if (!cleaned) return;
    const previous = segments.at(-1);
    if (previous?.voiceId === voiceId) previous.text += ` ${cleaned}`;
    else segments.push({ voiceId, text: cleaned });
  };

  while ((match = marker.exec(source))) {
    append(source.slice(cursor, match.index), activeVoice);
    if (VOICE_IDS.has(match[1])) activeVoice = match[1];
    else append(match[0], activeVoice);
    cursor = marker.lastIndex;
  }
  append(source.slice(cursor), activeVoice);
  return segments;
}
