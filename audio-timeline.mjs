export function mergeAudioSegments(segments, sampleRate, gapSeconds = 0.22) {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) throw new TypeError("Geçerli örnekleme hızı gerekli.");
  const valid = segments.filter(segment => segment.audio instanceof Float32Array && segment.audio.length > 0);
  const gapSamples = Math.max(0, Math.round(sampleRate * gapSeconds));
  const totalSamples = valid.reduce((sum, segment) => sum + segment.audio.length, 0) + Math.max(0, valid.length - 1) * gapSamples;
  const samples = new Float32Array(totalSamples);
  const cues = [];
  const sceneCues = [];
  let offset = 0;
  for (let index = 0; index < valid.length; index++) {
    const segment = valid[index];
    const start = offset / sampleRate;
    samples.set(segment.audio, offset);
    offset += segment.audio.length;
    const cue = { start, end: offset / sampleRate, text: String(segment.text || ""), voiceId: segment.voiceId, sceneIndex: segment.sceneIndex ?? index };
    cues.push(cue);
    const previousScene = sceneCues.at(-1);
    if (previousScene && previousScene.sceneIndex === cue.sceneIndex) {
      previousScene.end = cue.end;
      previousScene.text = (previousScene.text + " " + cue.text).trim();
    } else {
      sceneCues.push({ start: cue.start, end: cue.end, text: cue.text, sceneIndex: cue.sceneIndex });
    }
    if (index < valid.length - 1) offset += gapSamples;
  }
  return { samples, cues, sceneCues, duration: samples.length / sampleRate };
}

export function wavBlob(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  write(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); write(8, "WAVE");
  write(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, value < 0 ? value * 0x8000 : value * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export function buildSceneTimings(scenes, cues, duration) {
  if (!Array.isArray(scenes) || !Number.isFinite(duration) || duration < 0) {
    throw new TypeError("Geçerli sahne listesi ve ses süresi gerekli.");
  }
  const byIndex = new Map((Array.isArray(cues) ? cues : [])
    .filter(cue => Number.isInteger(cue.sceneIndex) && Number.isFinite(cue.start) && Number.isFinite(cue.end))
    .map(cue => [cue.sceneIndex, cue]));
  const timings = new Array(scenes.length);
  let index = 0;
  let cursor = 0;
  while (index < scenes.length) {
    const cue = byIndex.get(index);
    if (cue) {
      const start = Math.max(cursor, Math.max(0, cue.start));
      const end = Math.min(duration, Math.max(start, cue.end));
      timings[index] = { start, end };
      cursor = end;
      index++;
      continue;
    }
    const groupStart = index;
    while (index < scenes.length && !byIndex.has(index)) index++;
    const nextCue = byIndex.get(index);
    const boundary = nextCue ? Math.max(cursor, nextCue.start) : duration;
    const weights = scenes.slice(groupStart, index).map(scene => Math.max(1, String(scene.narration || "").length));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let offset = cursor;
    for (let j = groupStart; j < index; j++) {
      const end = j === index - 1 ? boundary : offset + (boundary - cursor) * weights[j - groupStart] / totalWeight;
      timings[j] = { start: offset, end: Math.max(offset, end) };
      offset = end;
    }
    cursor = boundary;
  }
  return timings;
}
