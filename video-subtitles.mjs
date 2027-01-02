export function getActiveSubtitle(cues, elapsed, sceneIndex) {
  if (!Array.isArray(cues) || !Number.isFinite(elapsed) || !Number.isInteger(sceneIndex)) return "";
  const cue = cues.find(item =>
    item && item.sceneIndex === sceneIndex &&
    Number.isFinite(item.start) && Number.isFinite(item.end) &&
    elapsed >= item.start && elapsed < item.end
  );
  return cue ? String(cue.text || "").replace(/\\s+/g, " ").trim() : "";
}

export function isSubtitleEnabled(value) {
  return value !== "off";
}
