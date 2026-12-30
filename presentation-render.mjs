export function getFadeThroughBackground(progress) {
  const value = Math.max(0, Math.min(1, Number(progress) || 0));
  if (value < 0.5) return { oldAlpha: 1 - value * 2, newAlpha: 0 };
  return { oldAlpha: 0, newAlpha: (value - 0.5) * 2 };
}

export function getSlideAudioStart(slide) {
  return Math.max(0, Number(slide?.startSeconds) || 0);
}

export function getScheduledSlideAudioTime(audioStartAt, slide) {
  return Math.max(0, Number(audioStartAt) || 0) + getSlideAudioStart(slide);
}

export function getNarratedSlides(timeline) {
  return (timeline || []).filter(slide => Boolean(slide?.audioBlob));
}
