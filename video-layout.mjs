export function getImageFitRect(sourceWidth, sourceHeight, boxWidth, boxHeight, mode = "contain") {
  const sw = Math.max(1, Number(sourceWidth) || 1);
  const sh = Math.max(1, Number(sourceHeight) || 1);
  const bw = Math.max(1, Number(boxWidth) || 1);
  const bh = Math.max(1, Number(boxHeight) || 1);
  const scale = mode === "cover" ? Math.max(bw / sw, bh / sh) : Math.min(bw / sw, bh / sh);
  const width = sw * scale;
  const height = sh * scale;
  return { x: (bw - width) / 2, y: (bh - height) / 2, width, height };
}

export function getSceneLayout(width, height) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const portrait = h > w;
  const margin = Math.round(w * (portrait ? 0.065 : 0.055));
  const imageY = Math.round(h * (portrait ? 0.055 : 0.075));
  const imageHeight = Math.round(h * (portrait ? 0.50 : 0.59));
  const panelY = imageY + imageHeight + Math.round(h * 0.025);
  const panelBottom = Math.round(h * 0.055);
  return {
    margin,
    imageY,
    imageHeight,
    panelY,
    panelHeight: Math.max(1, h - panelY - panelBottom),
    panelBottom
  };
}
