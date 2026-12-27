import { resolveSceneSegments } from './multi-speaker.mjs';
import { mergeAudioSegments, wavBlob } from './audio-timeline.mjs';

export async function synthesizeEnpeScenes({ scenes, engine, defaultVoice = 'kadin_1', speed = 1, onProgress = () => {} }) {
  if (!Array.isArray(scenes) || !scenes.length) throw new Error('Seslendirilecek sahne bulunamadı.');
  if (!engine || typeof engine.synthesize !== 'function') throw new TypeError('Hazır Enpe motoru gerekli.');
  if (!Number.isFinite(speed) || speed < 0.5 || speed > 1.5) throw new RangeError('Ses hızı 0,5 ile 1,5 arasında olmalı.');
  const parts = [];
  let sampleRate = null;
  let completed = 0;
  const plan = scenes.flatMap((scene, sceneIndex) => resolveSceneSegments(scene.narration, scene.voiceId || defaultVoice)
    .map(segment => ({ ...segment, sceneIndex })));
  if (!plan.length) throw new Error('Seslendirilecek metin bulunamadı.');
  for (const segment of plan) {
    onProgress({ phase: 'synthesis', completed, total: plan.length, sceneIndex: segment.sceneIndex, voiceId: segment.voiceId });
    const result = await engine.synthesize(segment.text, segment.voiceId, {
      speed,
      onProgress: detail => onProgress({ phase: 'synthesis-step', completed, total: plan.length, sceneIndex: segment.sceneIndex, voiceId: segment.voiceId, detail })
    });
    if (!(result.samples instanceof Float32Array) || !result.samples.length) throw new Error('Enpe boş ses verisi döndürdü.');
    if (sampleRate !== null && sampleRate !== result.sampleRate) throw new Error('Konuşmacı seslerinin örnekleme hızları eşleşmiyor.');
    sampleRate = result.sampleRate;
    parts.push({ ...segment, audio: result.samples });
    completed++;
  }
  const merged = mergeAudioSegments(parts, sampleRate, 0.22);
  return {
    audioBlob: wavBlob(merged.samples, sampleRate),
    sampleRate,
    duration: merged.duration,
    cues: merged.cues,
    sceneCues: merged.sceneCues
  };
}
