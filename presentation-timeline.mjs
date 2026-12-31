const MIN_DURATION = 1;
const MAX_DURATION = 600;

export function clampSlideDuration(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 30;
  return Math.min(MAX_DURATION, Math.max(MIN_DURATION, Math.round(number)));
}

function rebuildTimeline(slides) {
  let cursor = 0;
  return slides.map((slide, index) => {
    const durationSeconds = clampSlideDuration(slide.durationSeconds);
    const item = {
      id: String(slide.id ?? "slide-" + (index + 1)),
      title: String(slide.title ?? "Slayt " + (index + 1)),
      durationSeconds,
      startSeconds: cursor,
      narration: String(slide.narration ?? ""),
      transition: slide.transition ?? "fade",
      transitionDuration: Number.isFinite(slide.transitionDuration) ? slide.transitionDuration : 0.6,
      source: slide.source ?? null,
      audioBlob: slide.audioBlob ?? null,
      voiceStatus: slide.voiceStatus ?? ""
    };
    cursor += durationSeconds;
    return item;
  });
}

export function createSlideTimeline(slides, defaultDurationSeconds = 30) {
  const duration = clampSlideDuration(defaultDurationSeconds);
  return rebuildTimeline((Array.isArray(slides) ? slides : []).map((slide, index) => ({
    ...slide,
    id: String(slide.id ?? "slide-" + (index + 1)),
    title: String(slide.title ?? "Slayt " + (index + 1)),
    durationSeconds: slide.durationSeconds ?? duration
  })));
}

export function updateSlideDuration(timeline, slideId, durationSeconds) {
  return rebuildTimeline((timeline || []).map(slide => ({
    ...slide,
    durationSeconds: slide.id === slideId ? clampSlideDuration(durationSeconds) : slide.durationSeconds
  })));
}

export function updateSlideSettings(timeline, slideId, settings) {
  return rebuildTimeline((timeline || []).map(slide => slide.id === slideId ? { ...slide, ...settings } : slide));
}

export function moveSlide(timeline, slideId, targetIndex) {
  const items = [...(timeline || [])];
  const from = items.findIndex(slide => slide.id === slideId);
  if (from < 0 || !items.length) return rebuildTimeline(items);
  const [item] = items.splice(from, 1);
  const to = Math.min(items.length, Math.max(0, Math.floor(Number(targetIndex) || 0)));
  items.splice(to, 0, item);
  return rebuildTimeline(items);
}

export function getTimelineDuration(timeline) {
  return (timeline || []).reduce((sum, slide) => sum + clampSlideDuration(slide.durationSeconds), 0);
}

export function addSlide(timeline, slide) {
  return rebuildTimeline([...(timeline || []), { id: String(slide?.id ?? "slide-" + Date.now()), title: String(slide?.title ?? "Yeni slayt"), durationSeconds: slide?.durationSeconds ?? 30, source: slide?.source ?? null, narration: slide?.narration ?? "", transition: slide?.transition ?? "fade", audioBlob: slide?.audioBlob ?? null }]);
}

export function removeSlide(timeline, slideId) {
  const items = [...(timeline || [])];
  if (items.length <= 1) return rebuildTimeline(items);
  return rebuildTimeline(items.filter(slide => slide.id !== slideId));
}

export function getNarrationMatchedSlideDuration(audioDurationSeconds, extraHoldSeconds = 1) {
  const audioDuration = Number(audioDurationSeconds);
  const extraHold = Number(extraHoldSeconds);
  if (!Number.isFinite(audioDuration) || audioDuration < 0) {
    throw new TypeError("Geçerli ses süresi gerekli.");
  }
  const hold = Number.isFinite(extraHold) ? Math.max(0, extraHold) : 1;
  return clampSlideDuration(Math.ceil(audioDuration + hold));
}
