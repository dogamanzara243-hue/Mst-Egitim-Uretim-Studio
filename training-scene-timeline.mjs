const MIN_DURATION = 1;
const MAX_DURATION = 600;

function clampDuration(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 10;
  return Math.min(MAX_DURATION, Math.max(MIN_DURATION, Math.round(number)));
}

function rebuild(scenes) {
  let cursor = 0;
  return scenes.map((scene, index) => {
    const durationSeconds = clampDuration(scene.durationSeconds ?? scene.estimated_seconds ?? 10);
    const item = {
      ...scene,
      id: String(scene.id ?? "training-scene-" + (scene.scene_number ?? index + 1)),
      scene_number: index + 1,
      title: String(scene.title ?? scene.heading ?? "Sahne " + (index + 1)),
      heading: String(scene.heading ?? scene.title ?? "Sahne " + (index + 1)),
      narration: String(scene.narration ?? ""),
      visualDirection: String(scene.visualDirection ?? scene.visual_direction ?? ""),
      durationSeconds,
      startSeconds: cursor,
      endSeconds: cursor + durationSeconds,
      transition: scene.transition === "cut" ? "cut" : "fade",
      imageFile: scene.imageFile ?? null,
      audioBlob: scene.audioBlob ?? null
    };
    cursor += durationSeconds;
    return item;
  });
}

export function createTrainingSceneTimeline(scenes = []) {
  return rebuild(Array.isArray(scenes) ? scenes : []);
}

export function updateTrainingScene(timeline, sceneId, settings = {}) {
  return rebuild((timeline || []).map(scene => scene.id === sceneId ? { ...scene, ...settings } : scene));
}

export function moveTrainingScene(timeline, sceneId, targetIndex) {
  const items = [...(timeline || [])];
  const from = items.findIndex(scene => scene.id === sceneId);
  if (from < 0) return rebuild(items);
  const [scene] = items.splice(from, 1);
  const target = Math.min(items.length, Math.max(0, Math.floor(Number(targetIndex) || 0)));
  items.splice(target, 0, scene);
  return rebuild(items);
}

export function addTrainingScene(timeline, scene = {}) {
  return rebuild([...(timeline || []), {
    ...scene,
    id: String(scene.id ?? "training-scene-new-" + Date.now()),
    title: scene.title ?? "Yeni sahne",
    heading: scene.heading ?? scene.title ?? "Yeni sahne",
    narration: scene.narration ?? "",
    durationSeconds: scene.durationSeconds ?? 10
  }]);
}

export function removeTrainingScene(timeline, sceneId) {
  const items = [...(timeline || [])];
  if (items.length <= 1) return rebuild(items);
  return rebuild(items.filter(scene => scene.id !== sceneId));
}

export function getTrainingTimelineDuration(timeline) {
  return (timeline || []).reduce((total, scene) => total + clampDuration(scene.durationSeconds), 0);
}
