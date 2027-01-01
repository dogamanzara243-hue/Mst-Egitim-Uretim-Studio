export function normalizeCameraMotion(mode) {\n  return ["zoom-in", "zoom-out", "pan", "none"].includes(mode) ? mode : "zoom-in";\n}\n\nexport function getKenBurnsTransform(progress, sceneIndex = 0, mode = "zoom-in") {
  const t = Math.min(1, Math.max(0, Number(progress) || 0));
  const direction = Math.abs(Number(sceneIndex) || 0) % 2 === 0 ? 1 : -1;
  return {
    scale: 1 + 0.08 * t,
    offsetX: (t - 0.5) * 0.035 * direction,
    offsetY: (0.5 - t) * 0.018 * direction
  };
}

export function getTransitionProgress(elapsed, sceneStart, fadeDuration = 0.45) {
  const duration = Math.max(0.001, Number(fadeDuration) || 0.45);
  const t = Math.min(1, Math.max(0, (Number(elapsed) - Number(sceneStart)) / duration));
  return t * t * (3 - 2 * t);
}

export function normalizeTransitionDuration(value) {
  const duration = Number(value);
  return [0.25, 0.45, 0.7].includes(duration) ? duration : 0.45;
}
