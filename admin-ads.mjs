const AD_PLACEMENTS = new Set(["homepage"]);
const AD_STATUSES = new Set(["draft", "published"]);

export function isSafeAdUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeAdPayload(input = {}) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const imageUrl = typeof input.image_url === "string" ? input.image_url.trim() : "";
  const targetUrl = typeof input.target_url === "string" ? input.target_url.trim() : "";
  const placement = input.placement;
  const status = input.status;

  if (title.length < 3 || title.length > 120) {
    throw new Error("Reklam başlığı 3–120 karakter arasında olmalıdır.");
  }
  if (description.length > 500) {
    throw new Error("Reklam açıklaması en fazla 500 karakter olabilir.");
  }
  if (!isSafeAdUrl(imageUrl) || !isSafeAdUrl(targetUrl)) {
    throw new Error("Görsel ve hedef bağlantısı geçerli HTTP veya HTTPS URL olmalıdır.");
  }
  if (!AD_PLACEMENTS.has(placement)) {
    throw new Error("Geçersiz reklam konumu.");
  }
  if (!AD_STATUSES.has(status)) {
    throw new Error("Geçersiz reklam durumu.");
  }

  return {
    title,
    description,
    image_url: imageUrl,
    target_url: targetUrl,
    placement,
    status
  };
}
