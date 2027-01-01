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

export function getLoginErrorMessage(error) {
  const code = typeof error?.code === "string" ? error.code : "";
  if (code === "email_not_confirmed") return "E-posta adresiniz henüz doğrulanmamış. Gelen kutunuzu kontrol edin.";
  if (code === "invalid_credentials") return "E-posta veya şifre hatalı. Kayıt sırasında kullandığınız bilgileri kontrol edin.";
  if (code === "user_banned") return "Bu hesap için giriş geçici olarak engellenmiş. Yöneticiyle görüşün.";
  if (code === "over_request_rate_limit" || code === "too_many_requests") return "Çok fazla giriş denemesi yapıldı. Bir süre bekleyip tekrar deneyin.";
  const detail = typeof error?.message === "string" ? error.message.trim() : "";
  return detail ? `Giriş hatası: ${detail}` : "Giriş sırasında beklenmeyen bir hata oluştu. Tekrar deneyin.";
}
