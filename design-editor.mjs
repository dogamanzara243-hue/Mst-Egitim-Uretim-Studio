export const EDITOR_FORMATS = {
  poster: { id: "poster", label: "A4 dikey", width: 900, height: 1273 },
  infographic: { id: "infographic", label: "Dikey infografik", width: 900, height: 1600 },
  square: { id: "square", label: "Kare", width: 1080, height: 1080 },
  landscape: { id: "landscape", label: "Yatay", width: 1280, height: 720 }
};

export function getEditorFormat(id) {
  return EDITOR_FORMATS[id] || EDITOR_FORMATS.poster;
}

export function createDesignElement(type, index = 0) {
  const base = { id: "element-" + (index + 1), type, x: 90, y: 100 + index * 30, width: 420, height: 150, color: "#245b91", text: "Yeni metin", fontSize: 48, rotation: 0, textAlign: "left", fontWeight: "700" };
  if (type === "rect") return { ...base, width: 520, height: 180, color: "#245b91" };
  if (type === "circle") return { ...base, width: 180, height: 180, color: "#e87524" };
  if (type === "image") return { ...base, width: 480, height: 320, src: "" };
  return base;
}

export function normalizeDesignElement(element, index = 0) {
  const type = ["text", "rect", "circle", "image"].includes(element?.type) ? element.type : "text";
  const number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  return {
    ...createDesignElement(type, index),
    ...element,
    id: String(element?.id || "element-" + (index + 1)),
    type,
    x: Math.max(0, number(element?.x, 0)),
    y: Math.max(0, number(element?.y, 0)),
    width: Math.max(20, number(element?.width, 200)),
    height: Math.max(20, number(element?.height, 100)),
    fontSize: Math.min(180, Math.max(12, number(element?.fontSize, 48))),
    textAlign: ["left", "center", "right"].includes(element?.textAlign) ? element.textAlign : "left",
    fontWeight: ["400", "700"].includes(String(element?.fontWeight)) ? String(element.fontWeight) : "700",
    rotation: number(element?.rotation, 0),
    color: /^#[0-9a-f]{6}$/i.test(String(element?.color || "")) ? element.color : "#245b91",
    text: String(element?.text || "").slice(0, 500)
  };
}

export function hitTestDesignElement(elements, point) {
  return [...elements].reverse().find(element => {
    const width = Number(element.width) || 0;
    const height = Number(element.height) || 0;
    const centerX = Number(element.x) + width / 2;
    const centerY = Number(element.y) + height / 2;
    const angle = -(Number(element.rotation) || 0) * Math.PI / 180;
    const dx = point.x - centerX;
    const dy = point.y - centerY;
    const localX = dx * Math.cos(angle) - dy * Math.sin(angle) + width / 2;
    const localY = dx * Math.sin(angle) + dy * Math.cos(angle) + height / 2;
    return localX >= 0 && localX <= width && localY >= 0 && localY <= height;
  }) || null;
}

export function clampElementPosition(element, canvasWidth, canvasHeight) {
  const safe = normalizeDesignElement(element);
  return {
    ...safe,
    x: Math.min(Math.max(0, safe.x), Math.max(0, canvasWidth - safe.width)),
    y: Math.min(Math.max(0, safe.y), Math.max(0, canvasHeight - safe.height))
  };
}

export function createHistory(initialState, limit = 80) {
  return { past: [], present: structuredClone(initialState), future: [], limit };
}

export function pushHistory(history, nextState) {
  return {
    ...history,
    past: [...history.past, structuredClone(history.present)].slice(-history.limit),
    present: structuredClone(nextState),
    future: []
  };
}

export function undoHistory(history) {
  if (!history.past.length) return history;
  return {
    ...history,
    past: history.past.slice(0, -1),
    present: structuredClone(history.past[history.past.length - 1]),
    future: [structuredClone(history.present), ...history.future]
  };
}

export function redoHistory(history) {
  if (!history.future.length) return history;
  return {
    ...history,
    past: [...history.past, structuredClone(history.present)].slice(-history.limit),
    present: structuredClone(history.future[0]),
    future: history.future.slice(1)
  };
}
