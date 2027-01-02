const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function normalizeRotation(degrees) {
  return ((Math.round(Number(degrees) / 90) * 90) % 360 + 360) % 360;
}

export function calculateCenteredCrop(sourceWidth, sourceHeight, aspectRatio = 16 / 9, zoom = 1) {
  const width = Number(sourceWidth);
  const height = Number(sourceHeight);
  const ratio = Number(aspectRatio);
  const scale = Math.max(1, Math.min(4, Number(zoom) || 1));
  if (!(width > 0 && height > 0 && ratio > 0)) throw new TypeError("Geçerli görsel ölçüleri gerekli.");
  let cropWidth = width;
  let cropHeight = height;
  if (width / height > ratio) cropWidth = height * ratio;
  else cropHeight = width / ratio;
  cropWidth /= scale;
  cropHeight /= scale;
  return {
    x: Math.round((width - cropWidth) / 2),
    y: Math.round((height - cropHeight) / 2),
    width: Math.round(cropWidth),
    height: Math.round(cropHeight)
  };
}

async function loadBitmap(file) {
  if (!file || !ALLOWED_TYPES.has(file.type)) throw new TypeError("JPG, PNG veya WebP görsel gerekli.");
  if (typeof createImageBitmap !== "function") throw new Error("Bu tarayıcı görsel düzenlemeyi desteklemiyor.");
  return createImageBitmap(file);
}

function canvasToFile(canvas, sourceFile) {
  const type = ALLOWED_TYPES.has(sourceFile.type) ? sourceFile.type : "image/jpeg";
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) return reject(new Error("Düzenlenmiş görsel oluşturulamadı."));
    const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
    resolve(new File([blob], (sourceFile.name || "sahne-gorseli").replace(/\.[^.]+$/, "") + "-duzenlendi." + extension, { type }));
  }, type, 0.92));
}

export async function rotateImageFile(file, degrees) {
  const bitmap = await loadBitmap(file);
  const rotation = normalizeRotation(degrees);
  const sideways = rotation === 90 || rotation === 270;
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? bitmap.height : bitmap.width;
  canvas.height = sideways ? bitmap.width : bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) { bitmap.close?.(); throw new Error("Görsel düzenleme alanı açılamadı."); }
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(rotation * Math.PI / 180);
  context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  bitmap.close?.();
  return canvasToFile(canvas, file);
}

export async function cropImageFile(file, crop) {
  const bitmap = await loadBitmap(file);
  const x = Math.max(0, Math.min(bitmap.width - 1, Math.round(crop.x)));
  const y = Math.max(0, Math.min(bitmap.height - 1, Math.round(crop.y)));
  const width = Math.max(1, Math.min(bitmap.width - x, Math.round(crop.width)));
  const height = Math.max(1, Math.min(bitmap.height - y, Math.round(crop.height)));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) { bitmap.close?.(); throw new Error("Görsel kırpma alanı açılamadı."); }
  context.drawImage(bitmap, x, y, width, height, 0, 0, width, height);
  bitmap.close?.();
  return canvasToFile(canvas, file);
}
