const DEFAULTS = { size: 22, position: "bottom", color: "#ffffff", background: "dark" };
export function normalizeSubtitleStyle(input = {}) {
  const size = Number(input.size);
  const position = ["top", "bottom"].includes(input.position) ? input.position : DEFAULTS.position;
  const color = /^#[0-9a-f]{6}$/i.test(String(input.color || "")) ? String(input.color) : DEFAULTS.color;
  const background = ["dark", "none"].includes(input.background) ? input.background : DEFAULTS.background;
  return { size: Number.isFinite(size) && size >= 16 && size <= 30 ? Math.round(size) : DEFAULTS.size, position, color, background };
}
