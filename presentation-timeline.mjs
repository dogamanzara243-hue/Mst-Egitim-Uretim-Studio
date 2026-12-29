const MIN_DURATION = 1;
const MAX_DURATION = 600;

export function createSlideTimeline(slides, defaultDurationSeconds = 30) {
  const duration = clampDuration(defaultDurationSeconds);
  return (Array.isArray(slides) ? slides : []).map((slide, index) => ({
    id: String(slide.id ?? "slide-" + (index + 1)),
    title: String(slide.title ?? "Slayt " + (index + 1)),
    durationSeconds: duration,
    startSeconds: 0,
    narration: String(slide.narration ?? ""),
    transition: slide.transition ?? "fade",
    transitionDuration: Number.isFinite(slide.transitionDuration) ? slide.transitionDuration : 0.6,
    source: slide.source ?? null
  })).map((slide, index, list) => ({
    ...slide,
    startSeconds: list.slice(0, index).reduce((sum, item) => sum + item.durationSeconds, 0)
  }));
}

function clampDuration(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 30;
  return Math.min(MAX_DURATION, Math.max(MIN_DURATION, Math.round(number)));
}

export function updateSlideDuration(timeline, slideId, durationSeconds) {
  const duration = clampDuration(durationSeconds);
  return createSlideTimeline((timeline || []).map(slide => ({
    ...slide,
    durationSeconds: slide.id === slideId ? duration : slide.durationSeconds
  })), 30).map((slide, index) => ({ ...slide, ...((timeline || [])[index] || {}) , durationSeconds: slide.id === slideId ? duration : slide.durationSeconds, startSeconds: slide.startSeconds }));
}

export function moveSlide(timeline, slideId, targetIndex) {
  const items = [...(timeline || [])];
  const from = items.findIndex(slide => slide.id === slideId);
  if (from < 0 || !items.length) return createSlideTimeline(items);
  const [item] = items.splice(from, 1);
  const to = Math.min(items.length, Math.max(0, Math.floor(Number(targetIndex) || 0)));
  items.splice(to, 0, item);
  return createSlideTimeline(items);
}

export function getTimelineDuration(timeline) {
  return (timeline || []).reduce((sum, slide) => sum + clampDuration(slide.durationSeconds), 0);
}
