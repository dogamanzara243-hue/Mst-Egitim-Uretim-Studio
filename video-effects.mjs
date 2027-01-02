export function normalizeMusicVolume(value) {
  if (value === undefined || value === null || value === "") return 0.18;
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(1, Math.max(0, number)) : 0.18;
}

export function getTransitionFrame(type, progress) {
  const t = Math.min(1, Math.max(0, Number(progress) || 0));
  if (type === "cut") return { alpha: 1, offsetX: 0, scale: 1 };
  if (type === "slide-left") return { alpha: 1, offsetX: 1 - t, scale: 1 };
  if (type === "slide-right") return { alpha: 1, offsetX: t - 1, scale: 1 };
  if (type === "zoom") return { alpha: 1, offsetX: 0, scale: 1.08 - 0.08 * t };
  return { alpha: t, offsetX: 0, scale: 1 };
}
