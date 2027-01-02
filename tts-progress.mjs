export function getSynthesisProgress(info = {}) {
  const total = Number.isFinite(info.total) && info.total > 0 ? Math.floor(info.total) : 0;
  const completed = Math.min(total, Math.max(0, Number.isFinite(info.completed) ? Math.floor(info.completed) : 0));
  let fraction = 0;

  const detail = info.detail;
  if (detail && Number.isFinite(detail.sentences) && detail.sentences > 0) {
    const sentence = Math.min(detail.sentences, Math.max(0, Number(detail.sentence) - 1 || 0));
    const stepTotal = Number.isFinite(detail.total) && detail.total > 0 ? detail.total : 0;
    const step = stepTotal ? Math.min(stepTotal, Math.max(0, Number(detail.step) || 0)) / stepTotal : 0;
    fraction = (sentence + step) / detail.sentences;
  }

  const percent = total ? Math.round(((completed + fraction) / total) * 1000) / 10 : 0;
  return { percent: Math.min(100, Math.max(0, percent)), completed, total };
}
