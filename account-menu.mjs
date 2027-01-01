export function getAccountInitial(email) {
  const value = typeof email === "string" ? email.trim() : "";
  return (value[0] || "U").toLocaleUpperCase("tr-TR");
}

export function getAccountDisplayName(email, fullName) {
  if (typeof fullName === "string" && fullName.trim()) return fullName.trim();
  if (typeof email === "string" && email.trim()) return email.trim();
  return "Kullanıcı";
}
