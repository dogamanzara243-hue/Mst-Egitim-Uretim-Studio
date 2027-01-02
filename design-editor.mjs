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
  const base = { id: "element-" + (index + 1), type, x: 90, y: 100 + index * 30, width: 420, height: 150, color: "#245b91", text: "Yeni metin", fontSize: 48 };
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
    color: /^#[0-9a-f]{6}$/i.test(String(element?.color || "")) ? element.color : "#245b91",
    text: String(element?.text || "").slice(0, 500)
  };
}

export function clampElementPosition(element, canvasWidth, canvasHeight) {
  const safe = normalizeDesignElement(element);
  return {
    ...safe,
    x: Math.min(Math.max(0, safe.x), Math.max(0, canvasWidth - safe.width)),
    y: Math.min(Math.max(0, safe.y), Math.max(0, canvasHeight - safe.height))
  };
}
