export function normalizeDisplayName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name) throw new Error("Lütfen görünen adınızı girin.");
  if (name.length > 80) throw new Error("Görünen ad en fazla 80 karakter olabilir.");
  return name;
}

export function getProfileDisplayName(displayName, email) {
  if (typeof displayName === "string" && displayName.trim()) return displayName.trim();
  if (typeof email === "string" && email.trim()) return email.trim();
  return "Kullanıcı";
}
